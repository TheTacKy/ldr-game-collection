import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { useDialog } from '../../../shared/lib/useDialog';
import { Painter } from './painter';
import { creditOf } from './Picture';
import { frameAt, replayMs } from './replay';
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
    const draw = (share: number) => painter.draw(ctx, frameAt(strokes, share), from?.strokes);
    if (!watching) return draw(1);
    const start = performance.now(),
      ms = replayMs(strokes);
    let next = 0;
    const step = (now: number) => {
      const share = Math.min(1, Math.max(0, (now - start) / ms));
      draw(share);
      if (share < 1) next = requestAnimationFrame(step);
      else setWatching(false);
    };
    step(start);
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
        {got !== undefined && (got ? ' · got it' : ' · missed')}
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
