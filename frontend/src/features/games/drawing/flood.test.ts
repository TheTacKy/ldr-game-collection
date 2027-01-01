import { expect, it } from 'vitest';
import { flood } from './flood';

const COLORS: Record<string, number> = { ' ': 0xffffffff, '.': 0xffdddddd, '-': 0xff999999, '#': 0xff201e1c };
/** Fills a page drawn with letters, and shows what was filled as an `x`. */
function fill(rows: string[], x: number, y: number) {
  const width = rows[0]!.length,
    pixels = Uint32Array.from(rows.join(''), (letter) => COLORS[letter]!);
  const mask = flood(pixels, width, rows.length, x, y);
  return rows.map((row, j) => [...row].map((letter, i) => (mask[j * width + i] ? 'x' : letter)).join(''));
}

it('fills up to a wall', () => {
  const page = [
    '   ###   ', //
    '   # #   ',
    '   ###   ',
    '   ###   ',
  ];
  // One pixel of the wall as well, so that no pale rim is left.
  expect(fill(page, 0, 0)).toEqual([
    'xxxx##   ', //
    'xxxx #   ',
    'xxxx##   ',
    'xxxx##   ',
  ]);
  expect(fill(page, 4, 1)).toEqual([
    '   #x#   ', //
    '   xxx   ',
    '   #x#   ',
    '   ###   ',
  ]);
});
it('doesn’t leak through a one-pixel diagonal line', () => {
  expect(fill(['   #', '  # ', ' #  ', '#   '], 0, 0)).toEqual(['xxxx', 'xxx ', 'xx  ', 'x   ']);
  expect(fill(['#   ', ' #  ', '  # ', '   #'], 0, 3)).toEqual(['x   ', 'xx  ', 'xxx ', 'xxxx']);
});
it('goes through soft edges but not lines', () => {
  expect(fill(['  .  -#  '], 0, 0)).toEqual(['xxxxxx#  ']);
});
it('stays on the page', () => {
  expect(fill(['  ', '  '], 2, 2)).toEqual(['xx', 'xx']);
});
it('sees faint colour on a see-through page as nearly empty', () => {
  // Red at 4% and at 100%.
  const pixels = Uint32Array.from([0, 0x0a0000ff, 0, 0xff0000ff, 0xff0000ff, 0]);
  expect([...flood(pixels, 6, 1, 0, 0)]).toEqual([1, 1, 1, 1, 0, 0]);
});
it('filling 1600×1000 stays quick', () => {
  const pixels = new Uint32Array(1600 * 1000).fill(0xffffffff);
  // Lots of short walls to go around.
  for (let i = 0; i < pixels.length; i += 7) if (i % 1600 > 9) pixels[i] = 0xff000000;
  const times = Array.from({ length: 5 }, () => {
    const from = performance.now();
    expect(flood(pixels, 1600, 1000, 0, 0)[pixels.length - 1]).toBe(1);
    return performance.now() - from;
  });
  // About 60 ms on its own, over ten times that on a busy computer. This is here to catch a fill that takes seconds.
  expect(Math.min(...times)).toBeLessThan(2000);
});
