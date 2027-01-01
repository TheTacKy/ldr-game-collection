/** The page is this many units across and down on every screen. The server checks the same limits. */
export const PAGE = { width: 1600, height: 1000 };
export const MOST_POINTS = 8000;
/** What a line costs beside its points. */
const LINE_COST = 4;
const FILL_COST = 100;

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
/** What every squiggle is drawn with. */
export const SQUIGGLE = { tool: 'brush', color: '#1c1e20', width: 10, alpha: 100 } as const;
/** Kept as a stroke, so that undo brings the page back. */
const CLEAR: Stroke = { tool: 'clear', color: '#ffffff', width: 4, alpha: 100, points: [] };

/** What can be seen: everything after the last `clear`. */
export const shown = (strokes: readonly Stroke[]) =>
  strokes.slice(strokes.findLastIndex((s) => s.tool === 'clear') + 1);
/** Whether it's a line that follows the pointer. */
const isFreehand = (stroke?: Stroke) => stroke?.tool === 'brush' || stroke?.tool === 'eraser';

/** Changes the drawing in place, the same way on both sides. */
export function apply({ strokes, undone }: Sketch, message: StrokeMessage) {
  switch (message.type) {
    case 'stroke': {
      const { tool, color, width, alpha, points } = message;
      strokes.push({ tool, color, width, alpha, points: [...points] });
      undone.length = 0;
      return;
    }
    case 'more':
      // After an undo no line goes on, or what redo brings back might not fit any more.
      if (!undone.length && isFreehand(strokes.at(-1))) strokes.at(-1)!.points.push(...message.points);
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
/** What these take up, counted like the server does. */
export const costOf = (strokes: readonly Stroke[]) =>
  strokes.reduce((sum, s) => sum + (s.tool === 'fill' ? FILL_COST : LINE_COST + s.points.length / 2), 0);
/** The least that something new takes up. */
const leastCost = (tool: Tool) =>
  tool === 'fill' ? FILL_COST : LINE_COST + (tool === 'brush' || tool === 'eraser' ? 1 : 2);
/** Whether there's no room for one more of these. */
export const isFull = (strokes: readonly Stroke[], tool: Tool = 'brush') =>
  costOf(shown(strokes)) + leastCost(tool) > MOST_POINTS;

/** Where on the page something on the screen is, even just outside its edge. */
export function toPage(
  x: number,
  y: number,
  box: { left: number; top: number; width: number; height: number },
  page = PAGE,
) {
  const on = (share: number, size: number) => Math.round(Math.min(1, Math.max(0, share)) * size);
  return [on((x - box.left) / box.width, page.width), on((y - box.top) / box.height, page.height)] as const;
}

type Pen = Pick<CanvasRenderingContext2D, 'moveTo' | 'lineTo' | 'quadraticCurveTo'>;
/** One smooth line through two or more points: it bends at each point and passes halfway between them. */
export function trace(pen: Pen, points: readonly number[]) {
  const last = points.length - 2;
  pen.moveTo(points[0]!, points[1]!);
  for (let i = 2; i < last; i += 2)
    pen.quadraticCurveTo(
      points[i]!,
      points[i + 1]!,
      (points[i]! + points[i + 2]!) / 2,
      (points[i + 1]! + points[i + 3]!) / 2,
    );
  pen.lineTo(points[last]!, points[last + 1]!);
}
