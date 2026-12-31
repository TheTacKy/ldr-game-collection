import { isFreehand, type Stroke } from './page.js';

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
/** What a stroke takes beside its points, which are at most ten characters each. */
const STROKE_SIZE = 8;
/** For all of the drawings together, counted in points. That is half of what one message may be. */
export const MOST_KEPT = 50_000;
export const MOST_DRAWINGS = 200;

const sizeOf = (strokes: readonly Stroke[]) => strokes.reduce((sum, s) => sum + STROKE_SIZE + s.points.length / 2, 0);
const sizeOfAll = ({ strokes, from }: Drawing) => sizeOf(strokes) + sizeOf(from?.strokes ?? []);

/** Every finished drawing of this visit, over all the rounds they play. */
export class Album {
  all: readonly Drawing[] = [];

  /** One wasn't guessed after all: the newest is 1 `ago`. */
  missed(ago: number) {
    this.all = this.all.with(-ago, { ...this.all.at(-ago)!, got: false });
  }

  add(drawing: Drawing) {
    const all = [...this.all, drawing].slice(-MOST_DRAWINGS);
    const sizes = all.map(sizeOfAll);
    let sum = sizes.reduce((a, b) => a + b, 0);
    // Every drawing stays: the most detailed ones lose some of the points between the ends of their lines.
    while (sum > MOST_KEPT) {
      const most = sizes.indexOf(Math.max(...sizes));
      const { strokes, from } = all[most]!;
      let next: Drawing = {
        ...all[most]!,
        strokes: thin(strokes),
        ...(from && { from: { ...from, strokes: thin(from.strokes) } }),
      };
      // Nothing but dots and shapes, thousands of them.
      if (sizeOfAll(next) === sizes[most]) next = { ...next, strokes: strokes.slice(0, strokes.length >> 1) };
      if (sizeOfAll(next) === sizes[most]) delete next.from;
      all[most] = next;
      sum += sizeOfAll(next) - sizes[most]!;
      sizes[most] = sizeOfAll(next);
    }
    this.all = all;
  }
}

/** Every other point of the lines, and always both ends. */
const thin = (strokes: readonly Stroke[]) =>
  strokes.map((s) =>
    isFreehand(s) ? { ...s, points: s.points.filter((_, i, { length }) => (i >> 1) % 2 === 0 || i >= length - 2) } : s,
  );
