/**
 * How many sixths of a row each of `count` squares takes. There are three in a row, and the last rows get fewer but
 * wider ones instead of a gap. `wide` gives the first one two places.
 */
export function widths(count: number, wide = false): number[] {
  const all = Array<number>(count).fill(2);
  if (wide && count) all[0] = 4;
  const others = wide ? count - 1 : count,
    left = (wide ? count + 1 : count) % 3;
  if (left === 0) return all;
  // One on its own shares the row above with it.
  const halves = left === 2 ? 2 : 4;
  if (others >= halves) return all.fill(3, count - halves);
  return all.map((_, i) => (i === 0 && count % 2 ? 6 : 3));
}
