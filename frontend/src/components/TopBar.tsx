import type { ReactNode } from 'react';

export const APP_NAME = 'Photobooth';

export function TopBar({ onTitle, children }: { onTitle?: () => void; children?: ReactNode }) {
  return (
    <header className="topbar">
      {onTitle ? <button type="button" className="wordmark" onClick={onTitle}>{APP_NAME}</button> : <span className="wordmark">{APP_NAME}</span>}
      {children}
    </header>
  );
}
