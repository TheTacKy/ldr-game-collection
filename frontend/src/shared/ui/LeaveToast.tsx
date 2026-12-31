import { useEffect, useRef } from 'react';

interface Props {
  title: string;
  text: string;
  /** What going does, on its button. */
  action?: string;
  /** What staying is called. */
  stay?: string;
  /** Going isn't possible right now. */
  disabled?: boolean;
  onStay: () => void;
  onLeave: () => void;
}

/** Asks before something ends for good. */
export function LeaveToast({ title, text, action = 'Leave', stay = 'Stay', disabled, onStay, onLeave }: Props) {
  const stayRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const before = document.activeElement;
    stayRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onStay();
    };
    addEventListener('keydown', onKey);
    return () => {
      removeEventListener('keydown', onKey);
      if (before instanceof HTMLElement) before.focus();
    };
  }, [onStay]);
  return (
    <div className="toast" role="alertdialog" aria-labelledby="leave-title" aria-describedby="leave-text">
      <div>
        <p id="leave-title" className="toast-title">
          {title}
        </p>
        <p id="leave-text">{text}</p>
      </div>
      <div className="toast-actions">
        <button type="button" className="button" ref={stayRef} onClick={onStay}>
          {stay}
        </button>
        <button type="button" className="button primary" disabled={disabled} onClick={onLeave}>
          {action}
        </button>
      </div>
    </div>
  );
}
