/** The page is this many units across and down, whatever size it is on each screen. */
export const PAGE = { width: 1600, height: 1000 };
/** What starting a line costs beside its points, so that lots of dots can't take more room than long lines. */
export const LINE_COST = 4;
/** Filling an area is slow to draw, so a page takes at most 80. */
const FILL_COST = 100;
/** Far more than anybody draws in 90 seconds. */
export const MOST_POINTS = 8000;

export type Tool = 'brush' | 'eraser' | 'fill' | 'line' | 'box' | 'oval' | 'solidBox' | 'solidOval' | 'clear';
export interface Stroke {
  tool: Tool;
  /** #rrggbb */
  color: string;
  width: number;
  /** How solid it is, in percent. */
  alpha: number;
  /** x, y, x, y… Two opposite corners for a shape. */
  points: number[];
}
export type StrokeMessage =
  | ({ type: 'stroke' } & Stroke)
  | { type: 'more'; points: number[] }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'clear' };
export interface Sketch {
  strokes: Stroke[];
  /** What undo took away, with the last one first to come back. */
  undone: Stroke[];
}
/** Kept as a stroke, so that undo brings the page back. */
const CLEAR: Stroke = { tool: 'clear', color: '#ffffff', width: 4, alpha: 100, points: [] };
/** What every squiggle is drawn with. */
const SQUIGGLE = { tool: 'brush', color: '#1c1e20', width: 10, alpha: 100 };

/** What can be seen: everything after the last `clear`. */
export const shown = (strokes: readonly Stroke[]) =>
  strokes.slice(strokes.findLastIndex((s) => s.tool === 'clear') + 1);
export const costOf = (strokes: readonly Stroke[]) =>
  strokes.reduce((sum, s) => sum + (s.tool === 'fill' ? FILL_COST : LINE_COST + s.points.length / 2), 0);
/** Whether it's a line that follows the pointer. */
export const isFreehand = (stroke?: Stroke) => stroke?.tool === 'brush' || stroke?.tool === 'eraser';
/** Whether `more` has a line to go on with. After an undo it hasn't, or what redo brings back might not fit any more. */
const goesOn = ({ strokes, undone }: Sketch) => !undone.length && isFreehand(strokes.at(-1));

/** Changes the drawing in place, the same way as in the browser. */
export function apply(sketch: Sketch, message: StrokeMessage) {
  const { strokes, undone } = sketch;
  switch (message.type) {
    case 'stroke': {
      const { tool, color, width, alpha, points } = message;
      strokes.push({ tool, color, width, alpha, points: [...points] });
      undone.length = 0;
      return;
    }
    case 'more':
      if (goesOn(sketch)) strokes.at(-1)!.points.push(...message.points);
      return;
    case 'undo':
      if (strokes.length) undone.push(strokes.pop()!);
      return;
    case 'redo':
      if (undone.length) strokes.push(undone.pop()!);
      return;
    case 'clear': {
      const left = shown(strokes);
      if (!left.length) return;
      // Only one cleared page is remembered.
      strokes.splice(0, strokes.length - left.length);
      strokes.push({ ...CLEAR, points: [] });
      undone.length = 0;
    }
  }
}

const whole = (value: unknown, least: number, most: number): value is number =>
  Number.isInteger(value) && (value as number) >= least && (value as number) <= most;
const readPoints = (input: unknown, page: typeof PAGE): number[] | null =>
  Array.isArray(input) &&
  input.length > 0 &&
  input.length % 2 === 0 &&
  input.every((n, i) => whole(n, 0, i % 2 ? page.height : page.width))
    ? input
    : null;
const SHAPES: readonly unknown[] = ['line', 'box', 'oval', 'solidBox', 'solidOval'];
/** Whether a tool can start with this many points. */
const takes = (tool: unknown, count: number): tool is Tool =>
  tool === 'brush' || tool === 'eraser' || (tool === 'fill' && count === 1) || (SHAPES.includes(tool) && count === 2);

const TYPES: readonly unknown[] = ['stroke', 'more', 'undo', 'redo', 'clear'];
export const isMark = (type: unknown) => TYPES.includes(type);

/** What one person is drawing on. */
export class Page implements Sketch {
  readonly strokes: Stroke[] = [];
  readonly undone: Stroke[] = [];

  /** A `plain` page is for a squiggle, which is always a black line. */
  constructor(
    private plain = false,
    private size = PAGE,
  ) {}

  /** `stroke` starts a line and `more` goes on with it. Returns what to pass on. */
  take(input: Record<string, unknown>): StrokeMessage | null {
    const message = this.read(this.plain ? { ...input, ...SQUIGGLE } : input);
    if (message) apply(this, message);
    return message;
  }

  private read({ type, tool, color, width, alpha, points: input }: Record<string, unknown>): StrokeMessage | null {
    if (type === 'undo' || type === 'redo' || type === 'clear') return { type };
    const points = readPoints(input, this.size);
    if (!points) return null;
    const room = MOST_POINTS - costOf(shown(this.strokes));
    if (type === 'more') return goesOn(this) && points.length / 2 <= room ? { type, points } : null;
    if (!takes(tool, points.length / 2)) return null;
    if (typeof color !== 'string' || !/^#[0-9a-f]{6}$/.test(color)) return null;
    if (!whole(width, 4, 120) || !whole(alpha, 10, 100)) return null;
    const stroke = { tool, color, width, alpha, points };
    return costOf([stroke]) <= room ? { type: 'stroke', ...stroke } : null;
  }
}
