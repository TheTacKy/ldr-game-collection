import type { ReactNode } from 'react';

export const APP_NAME = 'Photobooth';

export function TopBar({ title = APP_NAME, onTitle, children }: { title?: string; onTitle?: () => void; children?: ReactNode }) {
  return (
    <header className="topbar">
      {onTitle ? <button type="button" className="wordmark" onClick={onTitle}>{title}</button> : <span className="wordmark">{title}</span>}
      {children}
    </header>
  );
}
