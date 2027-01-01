import { createContext, useContext, type MouseEvent } from 'react';
import type { Camera } from './useCamera';
import type { Microphone, MicState } from './useMicrophone';
import './media.css';

/** The camera and microphone, for whichever page of the room is showing. Null outside a room. */
export const Media = createContext<{ camera: Camera; mic: Microphone; unheard: string | null } | null>(null);

const PROBLEMS: Partial<Record<MicState, string>> = {
  blocked: 'Your microphone is blocked. Allow it from the icon beside the web address, then try again.',
  missing: 'No microphone found. Connect one, then try again.',
};

const SLASH = 'M4 4l16 16';

/** Two small icons, red with a line through while they're off. On your own video, or in the bar of a page without one. */
export function MediaButtons() {
  const media = useContext(Media);
  if (!media) return null;
  const { camera, mic } = media;
  const micOn = mic.state === 'on';
  const cameraOn = camera.state === 'ready' || camera.state === 'starting';
  const micLabel = mic.state === 'starting' ? 'Starting…' : micOn ? 'Turn off mic' : 'Turn on mic';
  const cameraLabel = cameraOn ? 'Turn off camera' : 'Turn on camera';
  // A mouse never takes the keyboard from a game, so the space bar doesn't press one of these again.
  const keepKeyboard = (e: MouseEvent) => e.preventDefault();
  return (
    <div className="media-buttons">
      <button
        type="button"
        className={`media-button${micOn ? '' : ' is-off'}`}
        aria-label={micLabel}
        title={micLabel}
        disabled={mic.state === 'starting'}
        onMouseDown={keepKeyboard}
        onClick={mic.toggle}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5.5 11.5a6.5 6.5 0 0013 0M12 18v3" />
          {!micOn && <path d={SLASH} />}
        </svg>
      </button>
      <button
        type="button"
        className={`media-button${cameraOn ? '' : ' is-off'}`}
        aria-label={cameraLabel}
        title={cameraLabel}
        onMouseDown={keepKeyboard}
        onClick={cameraOn ? camera.stop : camera.start}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="2.5" y="6.5" width="12.5" height="11" rx="2.5" />
          <path d="M15 10.8l6-3.3v9l-6-3.3" />
          {!cameraOn && <path d={SLASH} />}
        </svg>
      </button>
    </div>
  );
}

/** On every page of a room, so either can be turned off at any time, and what's wrong is always said in one place. */
export function MediaControls({ onVideo }: { onVideo?: boolean }) {
  const media = useContext(Media);
  if (!media) return null;
  const problem = PROBLEMS[media.mic.state] ?? (media.unheard && `Click anywhere to hear ${media.unheard}.`);
  return (
    <div className="media-controls">
      {!onVideo && <MediaButtons />}
      {problem && (
        <p className="media-problem" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}
