import { StepButton } from './StepButton';

export const APP_NAME = 'LDR Game Collection';

export function TopBar({ onUp, onLeave }: { onUp?: () => void; onLeave?: () => void }) {
  return (
    <header className="topbar">
      {onLeave ? (
        <button type="button" className="wordmark" onClick={onLeave}>
          {APP_NAME}
        </button>
      ) : (
        <span className="wordmark">{APP_NAME}</span>
      )}
      {onUp && <StepButton direction="up" onStep={onUp} />}
      {onLeave && (
        <button type="button" className="button small" onClick={onLeave}>
          Leave
        </button>
      )}
    </header>
  );
}
