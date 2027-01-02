import type { ReactNode } from 'react';
import { MediaControls } from '../../features/camera/MediaControls';
import { ChangeLookButton } from '../../features/dress/RoomLook';
import { Logo } from './Logo';
import { StepButton } from './StepButton';
import { Volume } from './Volume';

interface Props {
  /** What this page is about, when that isn't the site itself. */
  title?: string;
  onUp?: () => void;
  onLeave?: () => void;
  /** In a game: ends it and goes back to the space, for both. */
  onBack?: () => void;
  /** Your own video is on this page, with the mic and camera buttons on it. */
  mediaOnVideo?: boolean;
  children?: ReactNode;
}

export function TopBar({ title, onUp, onLeave, onBack, mediaOnVideo, children }: Props) {
  return (
    <header className="topbar">
      <Logo title={title} />
      {onUp && <StepButton direction="up" onStep={onUp} />}
      {children}
      <ChangeLookButton />
      <MediaControls onVideo={mediaOnVideo} />
      <Volume />
      {onLeave && (
        <button type="button" className="button small" onClick={onLeave}>
          Leave
        </button>
      )}
      {onBack && (
        <button type="button" className="button small" onClick={onBack}>
          Back to lobby
        </button>
      )}
    </header>
  );
}
