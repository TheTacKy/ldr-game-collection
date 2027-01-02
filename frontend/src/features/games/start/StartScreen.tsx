import { useState, type ReactNode } from 'react';
import './start.css';

export interface Start {
  /** What the game looks like, in a drawing. */
  picture: ReactNode;
  /** How it works, in a sentence or two. */
  how: string;
  onStart: () => void;
  /** What the button that starts it says. */
  label?: string;
  /** Another button, next to that one. */
  beside?: ReactNode;
}
interface Props extends Start {
  /** What to do here, or why it's paused. */
  status: string;
  stopped: boolean;
  /** What can be picked. */
  children: ReactNode;
}

/** Before a game starts: a big picture of it, a menu with its options, and Start. */
export function StartScreen({ status, stopped, picture, how, onStart, label = 'Start', beside, children }: Props) {
  const [open, setOpen] = useState(true);
  return (
    <fieldset className="start" disabled={stopped} data-closed={!open || undefined}>
      <section className="start-menu" aria-label="Options">
        <header>
          <p className={open || stopped ? 'game-status' : 'sr-only'} role="status">
            {status}
          </p>
          <button type="button" className="button" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? 'Hide' : 'Options'}
          </button>
        </header>
        {open && <div className="start-options">{children}</div>}
      </section>
      <div className="start-stage">
        <div className="start-picture" aria-hidden="true">
          {picture}
        </div>
        <p className="start-how">{how}</p>
        <div className="start-go">
          <button type="button" className="button primary" onClick={onStart}>
            {label}
          </button>
          {beside}
        </div>
      </div>
    </fieldset>
  );
}
