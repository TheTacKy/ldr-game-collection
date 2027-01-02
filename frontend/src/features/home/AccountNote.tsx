import { useState } from 'react';

const CLOSED = 'account-note-closed';

function wasClosed() {
  try {
    return localStorage.getItem(CLOSED) === 'yes';
  } catch {
    return false;
  }
}

/** Says what an account is good for, next to the buttons, until it has been closed once. */
export function AccountNote() {
  const [closed, setClosed] = useState(wasClosed);
  if (closed) return null;
  const close = () => {
    setClosed(true);
    try {
      localStorage.setItem(CLOSED, 'yes');
    } catch {
      // It shows again next time.
    }
  };
  return (
    <aside className="account-note" aria-label="Why sign up?">
      <p>An account keeps your avatars, for any laptop.</p>
      <button type="button" className="account-note-close" aria-label="Close" onClick={close}>
        <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
          <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>
    </aside>
  );
}
