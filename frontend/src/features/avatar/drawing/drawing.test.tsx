import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { BASICS, OPTIONS, type Extra } from '../look';
import { Avatar } from '../people';
import { EXTRA_BOXES, moved, wearsHat } from './extras';
import { FACES } from './faces';
import { HAIR } from './hair';

const put = (id: string, more: Partial<Extra> = {}): Extra => ({ id, x: 0, y: 0, size: 1, tilt: 0, ...more });
const ids = (kind: keyof typeof OPTIONS) => OPTIONS[kind].map(({ id }) => id).sort();
const [plain] = BASICS;

it('every option has its own drawing', () => {
  expect(Object.keys(HAIR).sort()).toEqual(ids('hair'));
  expect(Object.keys(FACES).sort()).toEqual(ids('face'));
  expect(Object.keys(EXTRA_BOXES).sort()).toEqual(ids('extra'));
  for (const kind of ['top', 'bottom', 'hair', 'face'] as const) {
    const drawings = OPTIONS[kind].map(({ id }) => renderToStaticMarkup(<Avatar look={{ ...plain, [kind]: id }} />));
    const shapes = drawings.map((svg) => svg.replace(/ style="[^"]*"/, ''));
    expect(new Set(shapes).size).toBe(shapes.length);
  }
});
it('drawn eyes use solid matte shapes without white highlights', () => {
  for (const { id } of OPTIONS.face) {
    const svg = renderToStaticMarkup(<svg>{FACES[id]}</svg>);
    expect(svg).not.toMatch(/<(?:circle|ellipse)[^>]*fill="#fff"/);
  }
});
it('an extra moves, grows and turns about its own middle', () => {
  const { x, y, width, height } = EXTRA_BOXES.flower!,
    cx = x + width / 2,
    cy = y + height / 2;
  expect(moved(put('flower', { x: 5, y: -3, size: 2, tilt: 30 }))).toBe(
    `translate(${cx + 5} ${cy - 3}) rotate(30) scale(2) translate(${-cx} ${-cy})`,
  );
});
it('hair lies flat under a hat on the head, not under one put somewhere else', () => {
  expect(wearsHat([put('glasses'), put('cap')])).toBe(true);
  expect(wearsHat([put('beanie', { x: 2, y: -3, tilt: 10 })])).toBe(true);
  expect(wearsHat([put('cap', { y: 40 })])).toBe(false);
  expect(wearsHat([put('headphones')])).toBe(false);
});
it('their own face replaces the drawn one, keeps their extras and is never mirrored', () => {
  const look = { ...plain, ownFace: true, extras: [put('glasses')] };
  const svg = renderToStaticMarkup(<Avatar look={look} face="blob:me" left />);
  expect(svg).toMatch(/class="unturned"><image[^>]*href="blob:me"[^>]*><\/image><g><g data-extra="glasses"/);
  expect(svg).not.toContain('class="eyes"');
});
it('without a look there is only a plain body with an empty outline', () => {
  const svg = renderToStaticMarkup(<Avatar />);
  expect(svg).toContain('stroke-dasharray');
  expect(svg).not.toContain('class="eyes"');
});
