import { expect, it } from 'vitest';
import { fromHsv, PALETTE, remember, toHsv } from './palette';

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

it('has 26 different colours that the server takes', () => {
  expect(PALETTE).toHaveLength(26);
  expect(new Set(PALETTE.map((c) => c.value)).size).toBe(26);
  expect(new Set(PALETTE.map((c) => c.name)).size).toBe(26);
  for (const { value } of PALETTE) expect(value).toMatch(/^#[0-9a-f]{6}$/);
});
it('takes a colour apart and puts it together again', () => {
  const steps = ['00', '01', '37', '80', 'c8', 'fe', 'ff'];
  const mixed = steps.flatMap((r) => steps.flatMap((g) => steps.map((b) => `#${r}${g}${b}`)));
  for (const hex of [...mixed, ...PALETTE.map((c) => c.value)]) {
    const back = channels(fromHsv(toHsv(hex)));
    channels(hex).forEach((n, i) => expect(Math.abs(n - back[i]!), hex).toBeLessThanOrEqual(1));
  }
});
it('knows the colours everybody knows', () => {
  expect(toHsv('#ff0000')).toEqual({ h: 0, s: 1, v: 1 });
  expect(toHsv('#0000ff')).toEqual({ h: 240, s: 1, v: 1 });
  expect(toHsv('#ffffff')).toEqual({ h: 0, s: 0, v: 1 });
  expect(toHsv('#000000')).toEqual({ h: 0, s: 0, v: 0 });
  expect(fromHsv({ h: 120, s: 1, v: 1 })).toBe('#00ff00');
  // Both ends of the square are red.
  expect(fromHsv({ h: 360, s: 1, v: 1 })).toBe('#ff0000');
});
it('remembers the last eight colours that aren’t swatches, newest first', () => {
  const used = ['#000001', '#000002', PALETTE[4]!.value, '#000001'];
  expect(used.reduce(remember, [])).toEqual(['#000001', '#000002']);
  const many = Array.from({ length: 12 }, (_, i) => `#0000${10 + i}`);
  expect(many.reduce(remember, [])).toEqual(many.slice(4).reverse());
});
