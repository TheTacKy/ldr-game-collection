import type { ReactNode } from 'react';
import { StepButton } from './StepButton';

export const APP_NAME = 'Photobooth';

export function TopBar({ onTitle, onUp, children }: { onUp?: () => void; onTitle?: () => void; children?: ReactNode }) {
  return (
    <header className="topbar">
      {onTitle ? <button type="button" className="wordmark" onClick={onTitle}>{APP_NAME}</button> : <span className="wordmark">{APP_NAME}</span>}
      {onUp && (
        <StepButton direction="up" onStep={onUp} />
      )}
      {children}
    </header>
  );
}
