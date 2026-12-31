import { costOf, type Stroke } from './page.js';

export interface Drawing {
  /** What it was meant to be. Null when nobody had to be told. */
  prompt: string | null;
  by: string;
  strokes: readonly Stroke[];
  /** The squiggle it was made from, which stays on top. */
  from?: { by: string; strokes: readonly Stroke[] };
  /** Whether it was guessed, where somebody had to. */
  got?: boolean;
}
/** For all of the drawings together. A point is at most ten characters, so this is half of what one message may be. */
export const MOST_KEPT = 50_000;
export const MOST_DRAWINGS = 200;

const costOfAll = ({ strokes, from }: Drawing) => costOf(strokes) + costOf(from?.strokes ?? []);

/** Every finished drawing of this visit, over all the rounds they play. */
export class Album {
  all: readonly Drawing[] = [];

  add(drawing: Drawing) {
    const all = [...this.all, drawing].slice(-MOST_DRAWINGS);
    const costs = all.map(costOfAll);
    let sum = costs.reduce((a, b) => a + b, 0);
    // Every drawing stays: the most detailed ones lose some of the points between the ends of their lines.
    while (sum > MOST_KEPT) {
      const most = costs.indexOf(Math.max(...costs));
      const { strokes, from } = all[most]!;
      let next: Drawing = {
        ...all[most]!,
        strokes: thin(strokes),
        ...(from && { from: { ...from, strokes: thin(from.strokes) } }),
      };
      // Nothing but dots, thousands of them.
      if (costOfAll(next) === costs[most]) next = { ...next, strokes: strokes.slice(0, strokes.length >> 1) };
      if (costOfAll(next) === costs[most]) delete next.from;
      all[most] = next;
      sum += costOfAll(next) - costs[most]!;
      costs[most] = costOfAll(next);
    }
    this.all = all;
  }
}

/** Every other point, and always both ends. */
const thin = (strokes: readonly Stroke[]) =>
  strokes.map((s) => ({
    ...s,
    points: s.points.filter((_, i, { length }) => (i >> 1) % 2 === 0 || i >= length - 2),
  }));
