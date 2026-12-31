import type { Painter } from './painter';
import type { Stroke } from './strokes';

/** `strokes` cut short, so that a painter which has `had` of their fills has at most one more to do. */
export function oneMoreFill(strokes: Stroke[], had: number): Stroke[] {
  let fills = 0;
  const end = strokes.findIndex((s) => s.tool === 'fill' && ++fills === had + 2);
  return end < 0 ? strokes : strokes.slice(0, end);
}

let last = Promise.resolve();

/** One turn at a time for everything that paints, with a frame shown in between, unless nobody is looking. */
const breath = () =>
  (last = last.then(
    () =>
      new Promise<void>((resolve) => {
        const go = () => void setTimeout(resolve);
        if (typeof requestAnimationFrame === 'undefined' || document.hidden) go();
        else requestAnimationFrame(go);
      }),
  ));

/**
 * Draws a picture one fill at a time with a breath before each, because many fills in one go freeze the page.
 * False if `signal` stopped it first, which it has to before the painter is given anything else.
 */
export async function paintGently(
  painter: Painter,
  ctx: CanvasRenderingContext2D,
  strokes: Stroke[],
  given: Stroke[] = [],
  signal?: AbortSignal,
) {
  for (let had = 0; ; had++) {
    await breath();
    if (signal?.aborted) return false;
    const part = oneMoreFill(strokes, had);
    painter.draw(ctx, part, given);
    if (part === strokes) return true;
  }
}
