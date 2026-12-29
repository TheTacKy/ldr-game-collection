import { useEffect, useState } from 'react';

/** Asks once, in place, before something that can't be undone. */
export function ConfirmButton({
  label,
  confirm,
  onConfirm,
}: {
  label: string;
  confirm: string;
  onConfirm: () => void;
}) {
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!asking) return;
    const timer = setTimeout(() => setAsking(false), 5000);
    return () => clearTimeout(timer);
  }, [asking]);
  return (
    <button
      type="button"
      className={`button${asking ? ' is-asking' : ''}`}
      onClick={() => (asking ? onConfirm() : setAsking(true))}
      onBlur={() => setAsking(false)}
    >
      <span className="swap" aria-live="polite">
        <span aria-hidden={asking}>{label}</span>
        <span aria-hidden={!asking}>{confirm}</span>
      </span>
    </button>
  );
}
