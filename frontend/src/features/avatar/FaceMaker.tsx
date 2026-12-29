import { useState } from 'react';
import { LiveVideo } from '../camera/LiveVideo';
import { CameraMessage } from '../camera/CameraMessage';
import type { Camera } from '../camera/useCamera';
import { NOBODY } from '../games/photobooth/scene/cutout/cutoutMessages';
import { useCutout } from '../games/photobooth/scene/cutout/useCutout';
import { grabSquare } from '../../shared/lib/draw';
import { FACE } from './faceShape';

/** Sharp enough for a small head, and quick to cut out. */
const PICTURE = 640;

/** Fit your head in the outline, and it becomes your avatar's head. */
export function FaceMaker({ camera, onFace }: { camera: Camera; onFace: (face: Blob) => void }) {
  const on = camera.state === 'ready';
  const cutout = useCutout(on);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  async function take() {
    const video = camera.videoRef.current;
    if (!video || !cutout.ref.current || busy) return;
    setBusy(true);
    setProblem('');
    try {
      onFace(await cutout.ref.current.face(await grabSquare(video, PICTURE)));
    } catch (error) {
      const nobody = error instanceof Error && error.message.includes(NOBODY);
      setProblem(
        nobody
          ? 'We couldn’t see your face. Move closer, so that your head fills the outline.'
          : 'That didn’t work. Try again, or pick another avatar.',
      );
    }
    setBusy(false);
  }

  return (
    <div className="face-maker">
      <div className="face-frame">
        {on && camera.track ? (
          <>
            <LiveVideo track={camera.track} mirrored label="Your camera" />
            <svg className="face-guide" viewBox="0 0 1 1" aria-hidden="true">
              <ellipse cx={FACE.x} cy={FACE.y} rx={FACE.rx} ry={FACE.ry} />
            </svg>
          </>
        ) : (
          <CameraMessage camera={camera} />
        )}
      </div>
      {on && (
        <button type="button" className="button" disabled={busy || cutout.state !== 'ready'} onClick={take}>
          {cutout.state === 'loading' ? 'Getting ready…' : 'Use my face'}
        </button>
      )}
      <p className="hint" role="status">
        {cutout.state === 'failed'
          ? 'This device can’t cut out your face. Pick another avatar.'
          : problem || (on ? 'Fit your head inside the outline.' : '')}
      </p>
    </div>
  );
}
