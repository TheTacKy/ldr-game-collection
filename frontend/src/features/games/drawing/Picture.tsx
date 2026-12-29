import { useEffect, useRef } from 'react';
import { PAGE, paint, type Stroke } from './strokes';

/** A finished drawing. */
export function Picture({ strokes, label }: { strokes: readonly Stroke[]; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (ctx) paint(ctx, strokes);
  }, [strokes]);
  return <canvas ref={ref} className="drawing-picture" {...PAGE} role="img" aria-label={label} />;
}
