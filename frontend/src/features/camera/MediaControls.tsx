import { createContext, useContext } from 'react';
import type { Camera } from './useCamera';
import type { Microphone, MicState } from './useMicrophone';

/** The camera and microphone, for whichever page of the room is showing. Null outside a room. */
export const Media = createContext<{ camera: Camera; mic: Microphone; unheard: string | null } | null>(null);

const MIC: Record<MicState, string> = {
  off: 'Turn on mic',
  starting: 'Starting…',
  on: 'Turn off mic',
  muted: 'Turn on mic',
  blocked: 'Turn on mic',
  missing: 'Turn on mic',
};
const PROBLEMS: Partial<Record<MicState, string>> = {
  blocked: 'Your microphone is blocked. Allow it from the icon beside the web address, then try again.',
  missing: 'No microphone found. Connect one, then try again.',
};

/** On every page of a room, so either can be turned off at any time. */
export function MediaControls() {
  const media = useContext(Media);
  if (!media) return null;
  const { camera, mic, unheard } = media;
  const cameraOn = camera.state === 'ready' || camera.state === 'starting';
  const problem = PROBLEMS[mic.state] ?? (unheard && `Click anywhere to hear ${unheard}.`);
  return (
    <div className="media-controls">
      <button type="button" className="button small" disabled={mic.state === 'starting'} onClick={mic.toggle}>
        {MIC[mic.state]}
      </button>
      <button type="button" className="button small" onClick={cameraOn ? camera.stop : camera.start}>
        {cameraOn ? 'Turn off camera' : 'Turn on camera'}
      </button>
      {problem && (
        <p className="media-problem" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}
