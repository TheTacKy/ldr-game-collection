import { useEffect, useRef } from 'react';
import { drawSoon } from './drawSoon';
import { paintGently } from './gently';
import { Painter } from './painter';
import type { Drawing } from './sheet';
import { PAGE } from './strokes';
import { useSteady } from './useSteady';

/** One for all the finished pictures, because every painter keeps two whole pages. */
let shared: Painter | undefined;

/** The canvases that are painted to the end, by what's on them, so that the same picture isn't painted twice. */
export const painted = new Map<string, HTMLCanvasElement>();
export const keyOf = ({ strokes, from }: Drawing) => JSON.stringify([strokes, from?.strokes]);

/** A finished drawing. */
export function Picture({ drawing, label }: { drawing: Drawing; label: string }) {
  const steady = useSteady(drawing);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current,
      ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const gone = new AbortController(),
      key = keyOf(steady),
      { strokes, from } = steady;
    // Painted over by the picture, which can take a while behind one with many fills.
    ctx.fillStyle = '#575d61';
    ctx.font = '500 72px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Drawing…', PAGE.width / 2, PAGE.height / 2);
    drawSoon(async () => {
      shared ??= new Painter();
      if (await paintGently(shared, ctx, strokes, from?.strokes, gone.signal)) painted.set(key, canvas);
    }, gone.signal);
    return () => {
      gone.abort();
      painted.delete(key);
    };
  }, [steady]);
  return <canvas ref={ref} className="drawing-picture" {...PAGE} role="img" aria-label={label} />;
}

/** Who did what, as one of the two would say it. */
export function creditOf({ by, from }: Drawing, who: (id: string) => string) {
  return from ? `${who(from.by)} started it, ${who(by) === 'You' ? 'you' : who(by)} finished it` : who(by);
}
