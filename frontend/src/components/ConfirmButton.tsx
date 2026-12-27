import { useEffect, useState } from 'react';

/** Asks once, in place, before throwing photos away. */
export function ConfirmButton({ label, confirm, onConfirm, className = 'button' }: { label: string; confirm: string; onConfirm: () => void; className?: string }) {
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!asking) return;
    const timer = setTimeout(() => setAsking(false), 5000);
    return () => clearTimeout(timer);
  }, [asking]);
  return (
    <button type="button" className={`${className}${asking ? ' is-asking' : ''}`} onClick={() => (asking ? onConfirm() : setAsking(true))} onBlur={() => setAsking(false)}>
      <span className="swap" aria-live="polite">
        <span aria-hidden={asking}>{label}</span>
        <span aria-hidden={!asking}>{confirm}</span>
      </span>
    </button>
  );
}
