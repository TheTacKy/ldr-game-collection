import type { ReactNode } from 'react';

export const APP_NAME = 'Photobooth';

export function TopBar({ onTitle, onUp, children }: { onUp?: () => void; onTitle?: () => void; children?: ReactNode }) {
  return (
    <header className="topbar">
      {onTitle ? <button type="button" className="wordmark" onClick={onTitle}>{APP_NAME}</button> : <span className="wordmark">{APP_NAME}</span>}
      {onUp && (
        <button type="button" className="up" onClick={onUp}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 15l7-7 7 7" /></svg>Back up
        </button>
      )}
      {children}
    </header>
  );
}
