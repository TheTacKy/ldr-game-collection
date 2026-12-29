import { StepButton } from './StepButton';

export const APP_NAME = 'LDR Game Collection';

interface Props {
  /** What this page is about, when that isn't the site itself. */
  title?: string;
  onUp?: () => void;
  onLeave?: () => void;
  /** In a game: ends it and goes back to the space, for both. */
  onBack?: () => void;
}

export function TopBar({ title = APP_NAME, onUp, onLeave, onBack }: Props) {
  return (
    <header className="topbar">
      <span className="wordmark">{title}</span>
      {onUp && <StepButton direction="up" onStep={onUp} />}
      {onLeave && (
        <button type="button" className="button small" onClick={onLeave}>
          Leave
        </button>
      )}
      {onBack && (
        <button type="button" className="button small" onClick={onBack}>
          Back to space
        </button>
      )}
    </header>
  );
}
