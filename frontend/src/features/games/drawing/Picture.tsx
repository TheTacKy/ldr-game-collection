import { useEffect, useRef } from 'react';
import { Painter } from './painter';
import type { Drawing } from './sheet';
import { PAGE } from './strokes';

/** A finished drawing. */
export function Picture({ drawing: { strokes, from }, label }: { drawing: Drawing; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (ctx) new Painter().draw(ctx, strokes, from?.strokes);
  }, [strokes, from]);
  return <canvas ref={ref} className="drawing-picture" {...PAGE} role="img" aria-label={label} />;
}

/** Who did what, as one of the two would say it. */
export function creditOf({ by, from }: Drawing, who: (id: string) => string) {
  return from ? `${who(from.by)} started it, ${who(by) === 'You' ? 'you' : who(by)} finished it` : who(by);
}
