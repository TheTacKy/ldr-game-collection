import { useEffect, useRef } from 'react';
import { drawSoon } from './drawSoon';
import { Painter } from './painter';
import type { Drawing } from './sheet';
import { PAGE } from './strokes';
import { useSteady } from './useSteady';

/** One for all the finished pictures, because every painter keeps two whole pages. */
let shared: Painter | undefined;

/** A finished drawing. */
export function Picture({ drawing, label }: { drawing: Drawing; label: string }) {
  const { strokes, from } = useSteady(drawing);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const gone = new AbortController();
    drawSoon(() => (shared ??= new Painter()).draw(ctx, strokes, from?.strokes), gone.signal);
    return () => gone.abort();
  }, [strokes, from]);
  return <canvas ref={ref} className="drawing-picture" {...PAGE} role="img" aria-label={label} />;
}

/** Who did what, as one of the two would say it. */
export function creditOf({ by, from }: Drawing, who: (id: string) => string) {
  return from ? `${who(from.by)} started it, ${who(by) === 'You' ? 'you' : who(by)} finished it` : who(by);
}
