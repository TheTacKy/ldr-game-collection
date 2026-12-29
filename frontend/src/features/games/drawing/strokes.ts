/** The page is this many units across and down on every screen. The server checks the same limits. */
export const PAGE = { width: 1600, height: 1000 };
export const MOST_POINTS = 8000;
export const COLORS = [
  { name: 'Black', value: '#1c1e20' },
  { name: 'Red', value: '#c8372d' },
  { name: 'Blue', value: '#1f62b5' },
  { name: 'Green', value: '#2a7f45' },
  { name: 'Yellow', value: '#e6a817' },
] as const;
export const WIDTHS = [
  { name: 'Thin', value: 10 },
  { name: 'Thick', value: 34 },
] as const;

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
export const countPoints = (strokes: readonly Stroke[]) => strokes.reduce((n, s) => n + s.points.length / 2, 0);

/** Where on the page something on the screen is, even just outside its edge. */
export function toPage(x: number, y: number, box: { left: number; top: number; width: number; height: number }) {
  const on = (share: number, size: number) => Math.round(Math.min(1, Math.max(0, share)) * size);
  return [on((x - box.left) / box.width, PAGE.width), on((y - box.top) / box.height, PAGE.height)] as const;
}

export function paint(ctx: CanvasRenderingContext2D, strokes: readonly Stroke[]) {
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, PAGE.width, PAGE.height);
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const { color, width, points } of strokes) {
    ctx.strokeStyle = COLORS[color]?.value ?? COLORS[0].value;
    ctx.lineWidth = WIDTHS[width]?.value ?? WIDTHS[0].value;
    ctx.beginPath();
    ctx.moveTo(points[0]!, points[1]!);
    // To itself first, so that a single tap leaves a dot.
    for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i]!, points[i + 1]!);
    ctx.stroke();
  }
}
