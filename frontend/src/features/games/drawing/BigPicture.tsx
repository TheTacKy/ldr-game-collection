import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { useDialog } from '../../../shared/lib/useDialog';
import { outcome } from '../turns/words';
import { paintGently } from './gently';
import { Painter } from './painter';
import { creditOf, keyOf, painted } from './Picture';
import { replayOf } from './replay';
import type { Drawing } from './sheet';
import { PAGE } from './strokes';
import { useSteady } from './useSteady';

interface Props {
  drawings: Drawing[];
  /** Which of them is shown. */
  at: number;
  who: (id: string) => string;
  onShow: (at: number) => void;
  onClose: () => void;
}

/** One finished picture as large as fits, which can be watched being drawn. The arrow keys go through the others. */
export function BigPicture(props: Props) {
  // Outside the game, which switches its buttons off while it's paused.
  return createPortal(<Dialog {...props} />, document.body);
}

function Dialog({ drawings, at, who, onShow, onClose }: Props) {
  const ref = useDialog();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [painter] = useState(() => new Painter());
  const [watching, setWatching] = useState(false);
  const drawing = useSteady(drawings[at]!);

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    const { strokes, from } = drawing;
    if (!watching) {
      // The small picture has as many pixels, so once it's painted there's nothing left to work out.
      const ready = painted.get(keyOf(drawing));
      if (ready) return ctx.drawImage(ready, 0, 0);
      const stop = new AbortController();
      paintGently(painter, ctx, strokes, from?.strokes, stop.signal).catch(reportError);
      return () => stop.abort();
    }
    const replay = replayOf(strokes);
    let next = 0,
      last = performance.now();
    const step = (now: number) => {
      const { part, done } = replay(Math.max(0, now - last));
      last = now;
      painter.draw(ctx, part, from?.strokes);
      if (done) setWatching(false);
      else next = requestAnimationFrame(step);
    };
    step(last);
    return () => cancelAnimationFrame(next);
  }, [drawing, watching, painter]);

  const press = (e: KeyboardEvent) => {
    const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!by) return;
    e.preventDefault();
    setWatching(false);
    onShow((at + by + drawings.length) % drawings.length);
  };
  const watch = () => {
    // With reduced motion it's at the end straight away, which is what is shown already.
    if (watching || !matchMedia('(prefers-reduced-motion: reduce)').matches) setWatching(!watching);
  };
  const { prompt, got } = drawing;
  return (
    <dialog
      ref={ref}
      className="drawing-big"
      aria-labelledby="drawing-big-caption"
      onCancel={onClose}
      onKeyDown={press}
    >
      <canvas
        ref={canvas}
        {...PAGE}
        className="drawing-picture"
        role="img"
        aria-label={prompt ? `Drawing of ${prompt}` : 'Drawing'}
      />
      <p id="drawing-big-caption" aria-live="polite">
        {prompt && <strong>{prompt} · </strong>}
        {creditOf(drawing, who)}
        {got !== undefined && ` · ${outcome(got)}`}
      </p>
      <div className="actions">
        <button type="button" className="button primary" onClick={watch}>
          {watching ? 'Stop' : 'Watch it being drawn'}
        </button>
        <button type="button" className="button" onClick={onClose}>
          Close
        </button>
      </div>
    </dialog>
  );
}
