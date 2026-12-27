import { useEffect, useRef } from 'react';

export function LeaveToast({ inRoom, onStay, onLeave }: { inRoom: boolean; onStay: () => void; onLeave: () => void }) {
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
          Leave the photobooth?
        </p>
        <p id="leave-text">
          {inRoom
            ? 'Your room will close and its photos will be lost.'
            : 'This session will end and its photos will be lost.'}
        </p>
      </div>
      <div className="toast-actions">
        <button type="button" className="button" ref={stayRef} onClick={onStay}>
          Stay
        </button>
        <button type="button" className="button primary" onClick={onLeave}>
          Leave
        </button>
      </div>
    </div>
  );
}
