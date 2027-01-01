import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Painter } from './painter';
import { SQUIGGLE, type Stroke } from './strokes';

const SIZE = { width: 8, height: 4 };
type Call = [name: string, ...args: any[]];

/** Notes what is drawn. Every page reads as one plain colour. */
class FakeContext {
  calls: Call[] = [];
  pixel = [255, 255, 255, 255];
  constructor(readonly canvas: object) {
    return new Proxy(this, {
      get: (it: any, name: string) => it[name] ?? ((...args: unknown[]) => void it.calls.push([name, ...args])),
      set: (it: any, name: string, value) => {
        it[name] = value;
        if (name !== 'pixel') it.calls.push([name, value]);
        return true;
      },
    });
  }
  getImageData(_x: number, _y: number, width: number, height: number) {
    this.calls.push(['getImageData']);
    return { data: Uint8ClampedArray.from({ length: width * height * 4 }, (_, i) => this.pixel[i % 4]!) };
  }
}
let made: FakeContext[] = [];
beforeEach(() => {
  made = [];
  vi.stubGlobal('document', {
    createElement: () => {
      const canvas = { getContext: () => ctx },
        ctx = new FakeContext(canvas);
      made.push(ctx);
      return canvas;
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

const stroke = (more: Partial<Stroke>): Stroke => ({ ...SQUIGGLE, points: [1, 1], ...more });
const fill = (more: Partial<Stroke> = {}) => stroke({ tool: 'fill', color: '#c8372d', ...more });
const all = () => made.flatMap((ctx) => ctx.calls);
const count = (name: string) => all().filter(([called]) => called === name).length;
const values = (name: string) => all().flatMap(([called, value]) => (called === name ? [value] : []));
function setUp(paper?: string | null) {
  const painter = new Painter(SIZE, paper);
  const screen = new FakeContext({}) as unknown as CanvasRenderingContext2D;
  return (strokes: Stroke[], given?: Stroke[]) => painter.draw(screen, strokes, given);
}

it('a single point is drawn as a dot', () => {
  const draw = setUp();
  for (const points of [
    [5, 3],
    [5, 3, 5, 3, 5, 3],
  ]) {
    made.forEach((ctx) => (ctx.calls.length = 0));
    draw([stroke({ width: 34, points })]);
    expect(all().find(([name]) => name === 'arc')).toEqual(['arc', 5, 3, 17, 0, Math.PI * 2]);
    expect([count('fill'), count('stroke')]).toEqual([1, 0]);
  }
  draw([stroke({ points: [1, 1, 2, 2] })]);
  expect(count('stroke')).toBe(1);
});
it('draws every shape between two opposite corners', () => {
  const draw = setUp();
  const points = [6, 3, 2, 1];
  draw([stroke({ tool: 'box', points })]);
  draw([stroke({ tool: 'solidOval', points })]);
  expect(all()).toContainEqual(['rect', 6, 3, -4, -2]);
  expect(all()).toContainEqual(['ellipse', 4, 2, 2, 1, 0, 0, Math.PI * 2]);
  expect([count('stroke'), count('fill')]).toEqual([1, 1]);
});
it('the eraser is always solid, in the colour of the paper or as a hole', () => {
  const line = stroke({ tool: 'eraser', alpha: 20, points: [1, 1, 2, 2] });
  setUp()([line]);
  expect([values('strokeStyle'), values('globalAlpha')]).toEqual([['#ffffff'], [1]]);
  made = [];
  setUp(null)([line]);
  expect(values('globalCompositeOperation')).toEqual(['destination-out']);
  expect(values('globalAlpha')).toEqual([1]);
});
it('draws its lines at another size, instead of enlarging the picture', () => {
  const painter = new Painter({ width: 8, height: 5 }, null, 1.5);
  const screen = new FakeContext({}) as unknown as CanvasRenderingContext2D & FakeContext;
  painter.draw(screen, [stroke({ points: [1, 1, 6, 3] }), fill({ points: [3, 3] })]);
  const pages = made.map(({ canvas }) => canvas as HTMLCanvasElement);
  expect(pages.map(({ width, height }) => [width, height])).toEqual([
    [12, 8],
    [12, 8],
  ]);
  expect(all()).toContainEqual(['scale', 1.5, 1.5]);
  expect(all()).toContainEqual(['lineTo', 6, 3]);
  // So that every one of its pixels lands on one of the screen's, once that is scaled as much.
  const [, , ...place] = screen.calls.find(([name]) => name === 'drawImage')!;
  expect(place).toEqual([0, 0, 8, 8 / 1.5]);
  painter.letGo();
  expect(pages.map(({ width, height }) => width + height)).toEqual([0, 0]);
});
it('at the ordinary size nothing is scaled', () => {
  setUp()([stroke({ points: [1, 1, 6, 3] }), fill()]);
  expect(count('scale')).toBe(0);
});
it('fills with the colour, as see-through as it should be', () => {
  setUp()([fill({ color: '#ff0000', alpha: 50 })]);
  expect([...values('putImageData')[0].data.slice(0, 4)]).toEqual([255, 128, 128, 255]);
  made = [];
  const draw = setUp(null);
  made.forEach((ctx) => (ctx.pixel = [0, 0, 0, 0]));
  draw([fill({ color: '#c8372d', alpha: 50 })]);
  expect([...values('putImageData')[0].data.slice(0, 4)]).toEqual([200, 55, 45, 128]);
});
it('never repeats a fill while a line grows after it', () => {
  const draw = setUp();
  const strokes = [fill()];
  draw(strokes);
  draw(strokes);
  strokes.push(stroke({}));
  draw(strokes);
  strokes[1]!.points.push(2, 2);
  draw(strokes);
  // The server's copy of the same drawing.
  draw(structuredClone(strokes));
  expect(count('putImageData')).toBe(1);
});
it('starts again when something earlier changed', () => {
  const draw = setUp();
  const strokes = [stroke({}), fill(), stroke({})];
  draw(strokes);
  strokes[0]!.points.push(3, 3);
  draw(strokes);
  expect(count('putImageData')).toBe(2);
  draw(strokes, [stroke({})]);
  expect(count('putImageData')).toBe(3);
});
it('undoing many fills only repeats the last few', () => {
  const draw = setUp();
  const strokes = Array.from({ length: 80 }, () => fill());
  draw(strokes);
  expect(count('putImageData')).toBe(80);
  while (strokes.pop()) draw(strokes);
  expect(count('putImageData')).toBeLessThan(80 + 80 * 5);
});
it('shows nothing from before the last clear', () => {
  setUp()([stroke({ points: [7, 3] }), stroke({ tool: 'clear', points: [] }), stroke({ points: [1, 2] })]);
  expect(all().filter(([name]) => name === 'arc')).toEqual([['arc', 1, 2, 5, 0, Math.PI * 2]]);
});
it('a shape without a width or a height shows as a line', () => {
  for (const tool of ['box', 'oval', 'solidBox', 'solidOval'] as const)
    for (const points of [
      [2, 1, 6, 1],
      [2, 1, 2, 3],
    ]) {
      made = [];
      setUp()([stroke({ tool, points })]);
      expect(all()).toContainEqual(['lineTo', points[2], points[3]]);
      expect([count('stroke'), count('fill')]).toEqual([1, 0]);
    }
});
it('undoing and redoing a clear repeats no fills', () => {
  const draw = setUp();
  const clear = stroke({ tool: 'clear', points: [] });
  const page = [...Array.from({ length: 25 }, () => fill()), stroke({ points: [7, 3] })];
  draw(page);
  for (let i = 0; i < 3; i++) {
    draw([...page, clear]);
    draw([...page, clear, stroke({})]);
    draw([...page, clear, fill()]);
    draw([...page, clear]);
    draw(page);
  }
  expect(count('putImageData')).toBe(25 + 3);
  // The line after the fills is there again too.
  expect(all().filter(([name, x]) => name === 'arc' && x === 7).length).toBeGreaterThan(3);
  // And going further back repeats only the last few.
  draw(page.slice(0, 24));
  expect(count('putImageData')).toBe(25 + 3 + 4);
});
it('keeps no picture of a cleared page once the squiggle under it changes', () => {
  const draw = setUp();
  const page = [fill(), fill()];
  draw(page);
  draw([...page, stroke({ tool: 'clear', points: [] })]);
  draw(page, [stroke({})]);
  expect(count('putImageData')).toBe(4);
});
