import { expect, it } from 'vitest';
import { dotsAlong, passedBy } from './path';

const path = { from: { x: 100, y: 100 }, to: { x: 400, y: 100 } };

it('dots lead from beside somebody to where they are going, evenly', () => {
  const dots = dotsAlong(path);
  expect(dots.at(-1)).toEqual(path.to);
  expect(dots[0]!.x).toBeGreaterThan(110);
  const gaps = dots.slice(1).map((dot, i) => dot.x - dots[i]!.x);
  for (const gap of gaps) expect(gap).toBeCloseTo(gaps[0]!);
  expect(gaps[0]).toBeGreaterThan(15);
});
it('standing still has no dots, and even a short walk marks its destination', () => {
  expect(dotsAlong({ from: path.to, to: path.to })).toEqual([]);
  const to = { x: 110, y: 100 };
  expect(dotsAlong({ from: path.from, to })).toEqual([to]);
  expect(passedBy({ from: path.from, to }, [to], path.from)).toBe(0);
  expect(passedBy({ from: path.from, to }, [to], to)).toBe(1);
});
it('dots are gone once passed, and all of them on arriving', () => {
  const dots = dotsAlong(path);
  expect(passedBy(path, dots, path.from)).toBe(0);
  const halfway = passedBy(path, dots, { x: 250, y: 103 });
  expect(halfway).toBeGreaterThan(3);
  expect(dots[halfway]!.x).toBeGreaterThan(250);
  expect(passedBy(path, dots, path.to)).toBe(dots.length);
});
