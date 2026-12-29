import type { Camera, CameraState } from './useCamera';

const PROBLEMS: Partial<Record<CameraState, { title: string; fix: string }>> = {
  blocked: { title: 'Your camera is blocked', fix: 'Allow it from the icon beside the web address, then try again.' },
  missing: { title: 'No camera found', fix: 'Connect a camera, then try again.' },
  busy: { title: 'Your camera isn’t responding', fix: 'Close any other app that is using it, then try again.' },
  insecure: { title: 'The camera needs a secure page', fix: 'Open this site with an address that starts with https.' },
};

/** The same in a few words, for a small picture. */
export const cameraMessage = (state: CameraState) =>
  state === 'starting' ? 'Starting your camera…' : (PROBLEMS[state]?.title ?? 'Camera off');

/** Stands where the picture will be, until the camera is on. */
export function CameraMessage({ camera: { state, start } }: { camera: Camera }) {
  const problem = PROBLEMS[state];
  if (state === 'ready') return null;
  if (state === 'starting')
    return (
      <p className="scene-message" role="status">
        Starting your camera…
      </p>
    );
  if (!problem)
    return (
      <div className="scene-message">
        <button type="button" className="button primary big" onClick={start}>
          Allow camera
        </button>
      </div>
    );
  return (
    <div className="scene-message" role="alert">
      <h2>{problem.title}</h2>
      <p>{problem.fix}</p>
      <button type="button" className="button" onClick={start}>
        Try again
      </button>
    </div>
  );
}
