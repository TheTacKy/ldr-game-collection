import type { Direction } from '../lib/slide';

/** The visible twin of scrolling up or down a page. */
export function StepButton({ direction, onStep }: { direction: Direction; onStep: () => void }) {
  const up = direction === 'up';
  return (
    <button type="button" className={`step is-${direction}`} onClick={onStep}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={up ? 'M5 15l7-7 7 7' : 'M5 9l7 7 7-7'} />
      </svg>
      {up ? 'Back up' : 'Scroll down'}
    </button>
  );
}
