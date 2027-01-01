import { useEffect, useRef } from 'react';
import { Painter } from '../../../drawing/painter';
import type { Layout } from '../layouts';
import { pageOf } from '../stripPicture';
import type { DoodleBook } from './doodleBook';

interface Props {
  book: DoodleBook;
  who: string;
  layout: Layout;
  /** The strip's width divided by its height. */
  ratio: number;
}

/**
 * One person's marks, on a canvas no finer than the screen. Only redrawn when those marks change, and once a frame at
 * most.
 */
export function Layer({ book, who, layout, ratio }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext('2d')!,
      page = pageOf(layout);
    let frame = 0,
      scale = 0,
      painter: Painter | null = null;
    const draw = () => {
      frame = 0;
      const strokes = book.strokesOf(who);
      ctx.resetTransform();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // Its pages take a lot of memory, so only once there's something to draw.
      if (!scale || !strokes.length) return;
      ctx.scale(scale, scale);
      (painter ??= new Painter(page, null, scale)).draw(ctx, strokes);
    };
    const fit = () => {
      const width = Math.min(page.width, Math.round(canvas.clientWidth * devicePixelRatio));
      if (!width || width / page.width === scale) return;
      scale = width / page.width;
      Object.assign(canvas, { width, height: Math.round(width / ratio) });
      painter?.letGo();
      painter = null;
      draw();
    };
    const stop = book.subscribe((changed) => {
      if (changed === null || changed === who) frame ||= requestAnimationFrame(draw);
    });
    const size = new ResizeObserver(fit);
    size.observe(canvas);
    fit();
    return () => {
      stop();
      size.disconnect();
      cancelAnimationFrame(frame);
      painter?.letGo();
    };
  }, [book, who, layout, ratio]);
  return <canvas ref={ref} />;
}
