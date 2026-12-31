/** The page is this many units across and down on every screen. The server checks the same limits. */
export const PAGE = { width: 1600, height: 1000 };
export const MOST_POINTS = 8000;
export const COLORS = [
  { name: 'Black', value: '#1c1e20' },
  { name: 'Red', value: '#c8372d' },
  { name: 'Blue', value: '#1f62b5' },
  { name: 'Green', value: '#2a7f45' },
  { name: 'Yellow', value: '#e6a817' },
  { name: 'Pink', value: '#ee7fae' },
  { name: 'Purple', value: '#7b4bb0' },
  { name: 'Brown', value: '#86542f' },
] as const;
const PAPER = '#fff';
/** What rubs out: a wide line in the colour of the page, so that undo works on it too. */
export const ERASER = { color: COLORS.length, width: 2 };
export const WIDTHS = [
  { name: 'Thin', value: 10 },
  { name: 'Thick', value: 34 },
  { name: 'Eraser', value: 80 },
] as const;
/** What a line costs beside its points. */
const LINE_COST = 4;

export interface Stroke {
  color: number;
  width: number;
  /** x, y, x, y… */
  points: number[];
}
export type StrokeMessage =
  ({ type: 'stroke' } & Stroke) | { type: 'more'; points: number[] } | { type: 'undo' } | { type: 'clear' };

/** Changes the drawing in place, the same way on both sides. */
export function apply(strokes: Stroke[], message: StrokeMessage) {
  switch (message.type) {
    case 'stroke':
      return void strokes.push({ color: message.color, width: message.width, points: [...message.points] });
    case 'more':
      return void strokes.at(-1)?.points.push(...message.points);
    case 'undo':
      return void strokes.pop();
    case 'clear':
      strokes.length = 0;
  }
}
/** How much of the page is used up, counted like the server does. */
export const costOf = (strokes: readonly Stroke[]) =>
  strokes.reduce((sum, s) => sum + LINE_COST + s.points.length / 2, 0);
/** Whether there's room for one more line. */
export const isFull = (strokes: readonly Stroke[]) => costOf(strokes) + LINE_COST + 1 > MOST_POINTS;

/** Where on the page something on the screen is, even just outside its edge. */
export function toPage(x: number, y: number, box: { left: number; top: number; width: number; height: number }) {
  const on = (share: number, size: number) => Math.round(Math.min(1, Math.max(0, share)) * size);
  return [on((x - box.left) / box.width, PAGE.width), on((y - box.top) / box.height, PAGE.height)] as const;
}

type Pen = Pick<CanvasRenderingContext2D, 'moveTo' | 'lineTo' | 'quadraticCurveTo'>;
/** One smooth line: it bends at each point and passes halfway between them. */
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
  // To itself, after a single tap, which leaves a dot.
  pen.lineTo(points[last]!, points[last + 1]!);
}

/** `given` is somebody else's squiggle. It stays on top, so that it can't be rubbed out. */
export function paint(ctx: CanvasRenderingContext2D, strokes: readonly Stroke[], given: readonly Stroke[] = []) {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, PAGE.width, PAGE.height);
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const { color, width, points } of [...strokes, ...given]) {
    ctx.strokeStyle = color === ERASER.color ? PAPER : (COLORS[color]?.value ?? COLORS[0].value);
    ctx.lineWidth = WIDTHS[width]?.value ?? WIDTHS[0].value;
    ctx.beginPath();
    trace(ctx, points);
    ctx.stroke();
  }
}
