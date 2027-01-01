import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useDialog } from '../../shared/lib/useDialog';
import { PAGES, pageAfter } from './howTo';
import { SCENES } from './HowToScenes';
import './howTo.css';

const Arrow = ({ left }: { left?: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={left ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
  </svg>
);

/** Tab goes round the buttons. By itself it would leave for the page or the browser after the last one. */
function keepInside(e: KeyboardEvent<HTMLElement>) {
  const buttons = [...e.currentTarget.querySelectorAll<HTMLElement>('button:enabled')],
    [from, to] = e.shiftKey ? [buttons[0], buttons.at(-1)] : [buttons.at(-1), buttons[0]];
  if (e.target !== from && !(e.shiftKey && e.target === e.currentTarget)) return;
  e.preventDefault();
  to!.focus();
}

/** How the lobby works, in three pictures. */
export function HowToDialog({ onClose }: { onClose: () => void }) {
  const ref = useDialog(),
    next = useRef<HTMLButtonElement>(null);
  const [page, setPage] = useState(0);
  const Scene = SCENES[page]!,
    last = page === PAGES.length - 1;
  // The left arrow can't keep the focus on the first page.
  useLayoutEffect(() => {
    if (!page) next.current!.focus();
  }, [page]);
  return (
    <dialog
      ref={ref}
      className="account how-to"
      aria-labelledby="how-to-title"
      aria-describedby="how-to-words"
      // A click on the picture leaves the focus in here, where the arrow keys are heard.
      tabIndex={-1}
      onCancel={onClose}
      onKeyDown={(e) => {
        // They would walk around behind it.
        e.stopPropagation();
        if (e.key === 'Tab') keepInside(e);
        setPage(pageAfter(page, e.nativeEvent));
      }}
    >
      <div className="how-to-top">
        <h2 id="how-to-title">How to play</h2>
        <button type="button" className="how-to-close" aria-label="Close" onClick={onClose}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      <Scene key={page} />
      <p id="how-to-words" className="how-to-words" aria-live="polite">
        {PAGES[page]}
      </p>
      <div className="how-to-pages">
        <button
          type="button"
          className="button how-to-arrow"
          aria-label="Previous page"
          disabled={!page}
          onClick={() => setPage(page - 1)}
        >
          <Arrow left />
        </button>
        <p className="how-to-dots">
          <span className="sr-only">
            Page {page + 1} of {PAGES.length}
          </span>
          {PAGES.map((words, i) => (
            <i key={words} data-here={i === page || undefined} />
          ))}
        </p>
        <button
          ref={next}
          type="button"
          className={`button primary${last ? '' : ' how-to-arrow'}`}
          aria-label={last ? undefined : 'Next page'}
          onClick={() => (last ? onClose() : setPage(page + 1))}
        >
          {last ? 'Got it' : <Arrow />}
        </button>
      </div>
    </dialog>
  );
}
