import { beforeEach, expect, it, vi } from 'vitest';
import type { Sketch, Stroke } from '../../../drawing/strokes';
import { DoodleBook } from './doodleBook';

const PEN: Omit<Stroke, 'points'> = { tool: 'brush', color: '#c8372d', width: 20, alpha: 100 };
const line = (...points: number[]): Stroke => ({ ...PEN, points });
const drawn = (...strokes: Stroke[]): Sketch => ({ strokes, undone: [] });
const from = { by: 'leo', round: 1001, layout: '1x4' };
const play = vi.fn(() => true);
let book: DoodleBook;
/** What the server says. */
const hear = (doodles: Record<string, Sketch> = { me: drawn(), leo: drawn() }, sheet = '1x4', set = 1001) =>
  book.heard({ set, sheet, doodles });
const sent = () => (play.mock.calls as unknown as [{ type: string }][]).map(([message]) => message);
beforeEach(() => {
  play.mockClear();
  book = new DoodleBook('me', play);
});

it('sends a line while it’s drawn, in few messages', () => {
  hear();
  expect(book.begin(PEN, [10, 10])).toBe(true);
  book.draw([
    [12, 12], // Too close to see.
    [30, 30],
    [50, 50],
  ]);
  book.draw([[70, 70]]);
  book.flush();
  book.flush();
  book.end();
  const where = { round: 1001, layout: '1x4' };
  expect(sent()).toEqual([
    { type: 'stroke', ...line(10, 10), ...where },
    { type: 'more', points: [30, 30, 50, 50, 70, 70], ...where },
  ]);
  expect(book.mine.strokes).toEqual([line(10, 10, 30, 30, 50, 50, 70, 70)]);
});
it('draws nothing before the server has said how things stand', () => {
  expect(book.begin(PEN, [10, 10])).toBe(false);
  hear({ leo: drawn() }); // Nor for somebody who isn't on the photos.
  expect(book.begin(PEN, [10, 10])).toBe(false);
  expect(play).not.toHaveBeenCalled();
});
it('keeps our own newest marks, and always takes theirs', () => {
  hear();
  book.begin(PEN, [10, 10]);
  hear({ me: drawn(), leo: drawn(line(5, 5)) }); // From before our line arrived there.
  expect(book.mine.strokes).toHaveLength(1);
  book.receive({ type: 'more', points: [40, 40], ...from });
  expect(book.on('1x4')).toEqual([[line(10, 10)], [line(5, 5, 40, 40)]]);
});
it('takes the server’s for both after a new connection, a new set or another layout', () => {
  const theirs = { me: drawn(line(1, 1)), leo: drawn() };
  for (const change of [
    () => {
      book.reconnect();
      expect(book.begin(PEN, [9, 9])).toBe(false);
      hear(theirs);
    },
    () => hear(theirs, '1x4', 1002),
    () => hear(theirs, '2x2'),
  ]) {
    hear();
    book.begin(PEN, [10, 10]);
    change();
    expect(book.mine.strokes).toEqual([line(1, 1)]);
    book.draw([[90, 90]]); // The line from before is over.
    expect(book.mine.strokes).toEqual([line(1, 1)]);
  }
});
it('ignores marks for another set or layout', () => {
  hear();
  book.receive({ type: 'stroke', ...line(5, 5), ...from, round: 1000 });
  book.receive({ type: 'stroke', ...line(5, 5), ...from, layout: '2x2' });
  expect(book.on('1x4')).toEqual([]);
});
it('shows marks only on the layout they were drawn on', () => {
  hear({ me: drawn(line(1, 1)), leo: drawn() });
  expect([book.hasMarks, book.on('1x4').length, book.on('2x2').length]).toEqual([true, 1, 0]);
  book.turnTo('2x2');
  expect([book.sheet, book.hasMarks, book.mine.strokes]).toEqual(['2x2', false, []]);
});
it('ends the line before undoing it, and says nothing when there’s nothing to undo', () => {
  hear();
  book.revise('undo');
  book.revise('clear');
  expect(play).not.toHaveBeenCalled();
  book.begin(PEN, [10, 10]);
  book.draw([[40, 40]]);
  book.revise('undo');
  expect(sent().map((m) => m.type)).toEqual(['stroke', 'more', 'undo']);
  book.revise('redo');
  book.draw([[80, 80]]);
  expect(book.mine.strokes).toEqual([line(10, 10, 40, 40)]);
  book.revise('clear');
  expect(book.hasMarks).toBe(false);
});
it('changes nothing between a new connection and the server’s answer', () => {
  hear({ me: { strokes: [line(1, 1)], undone: [line(2, 2)] }, leo: drawn() });
  book.reconnect();
  for (const type of ['undo', 'redo', 'clear'] as const) book.revise(type);
  expect(play).not.toHaveBeenCalled();
  expect(book.mine.strokes).toEqual([line(1, 1)]);
  hear({ me: drawn(line(1, 1)), leo: drawn() });
  book.revise('undo');
  expect([sent().map((m) => m.type), book.mine.strokes]).toEqual([['undo'], []]);
});
it('says whose marks changed', () => {
  const heard = vi.fn();
  hear();
  const stop = book.subscribe(heard);
  book.begin(PEN, [10, 10]);
  book.receive({ type: 'stroke', ...line(5, 5), ...from });
  hear();
  stop();
  hear();
  expect(heard.mock.calls).toEqual([['me'], ['leo'], [null]]);
});
