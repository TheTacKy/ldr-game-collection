/** The page is this many units across and down, whatever size it is on each screen. */
const PAGE = { width: 1600, height: 1000 };
/** Eight colours, and then the eraser, which is a line in the colour of the page. */
const COLORS = 9;
/** Thin, thick, and the eraser’s. */
const WIDTHS = 3;
/** What starting a line costs beside its points, so that lots of dots can't take more room than long lines. */
export const LINE_COST = 4;
/** Far more than anybody draws in 90 seconds. */
export const MOST_POINTS = 8000;

export interface Stroke {
  color: number;
  width: number;
  /** x, y, x, y… */
  points: number[];
}
export const costOf = (strokes: readonly Stroke[]) =>
  strokes.reduce((sum, s) => sum + LINE_COST + s.points.length / 2, 0);

const below = (value: unknown, limit: number): value is number =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) < limit;
const readPoints = (input: unknown): number[] | null =>
  Array.isArray(input) &&
  input.length > 0 &&
  input.length % 2 === 0 &&
  input.every((n, i) => below(n, (i % 2 ? PAGE.height : PAGE.width) + 1))
    ? input
    : null;

export const isMark = (type: unknown) => type === 'stroke' || type === 'more' || type === 'undo' || type === 'clear';

/** What one person is drawing on. */
export class Page {
  readonly strokes: Stroke[] = [];
  private cost = 0;

  /** `stroke` starts a line, `more` goes on with it, and `undo` and `clear` take lines away. Returns what to pass on. */
  take({ type, color, width, points: input }: Record<string, unknown>): object | null {
    if (type === 'undo' || type === 'clear') {
      this.cost -= costOf(this.strokes.splice(type === 'undo' ? -1 : 0));
      return { type };
    }
    const points = readPoints(input);
    if (!points) return null;
    const cost = points.length / 2 + (type === 'stroke' ? LINE_COST : 0);
    if (this.cost + cost > MOST_POINTS) return null;
    if (type === 'stroke') {
      if (!below(color, COLORS) || !below(width, WIDTHS)) return null;
      this.strokes.push({ color, width, points: [...points] });
    } else if (this.strokes.length) this.strokes.at(-1)!.points.push(...points);
    else return null;
    this.cost += cost;
    return { type, color, width, points };
  }
}
