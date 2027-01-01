import { useEffect, useRef } from 'react';
import { Film } from './Film';
import { ScenePreview } from '../scene/ScenePreview';
import { TopBar } from '../../../../shared/ui/TopBar';
import { makeCanvas } from '../../../../shared/lib/draw';
import { layoutOf } from '../strip/layouts';
import { sceneFor } from '../scene/scene';
import { combine, takePhoto } from './photo';
import type { Start } from '../messages';
import type { Camera } from '../../../camera/useCamera';
import type { CutoutHandle } from '../scene/cutout/useCutout';
import type { SharedRoom } from '../../../room/useRoom';
import { useClip } from './useClip';
import { useShoot } from './useShoot';

const THUMBNAIL = 156;

interface Props {
  start: Start;
  shared: SharedRoom;
  camera: Camera;
  cutout: CutoutHandle;
  onDone: (photos: Blob[]) => void;
  /** The moments before each flash, if they chose that and this browser can film them. */
  onClip: (clip: Blob) => void;
  onStop: (notice?: string) => void;
  /** Every photo is taken. From now on nobody can stop it. */
  onTaken: () => void;
  onLeave: () => void;
}

export function Shoot({ start, shared, camera, cutout, onDone, onClip, onStop, onTaken, onLeave }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { only } = start;
  const total = only === null ? layoutOf(start.strip.layout).photos : 1;

  function thumbnail() {
    const small = makeCanvas(THUMBNAIL);
    small.getContext('2d')!.drawImage(canvasRef.current!, 0, 0, THUMBNAIL, THUMBNAIL);
    return small.toDataURL('image/jpeg', 0.8);
  }
  async function take(turn: number, signal: AbortSignal) {
    const index = only ?? turn;
    const mine = await takePhoto(camera.videoRef.current!);
    signal.throwIfAborted(); // Stopped just as it was taken.
    const small = thumbnail();
    shared.sendPhoto(start.round, index, mine);
    const finished = shared
      .gather(index, start.people, signal)
      .then((photos) =>
        combine(
          photos.set(shared.me, mine),
          start.people,
          sceneFor(start.scene, index, start.people),
          cutout.state === 'ready' ? cutout.ref.current : null,
          only !== null,
        ),
      );
    return { finished, thumbnail: small };
  }
  const { count, shots, finishing } = useShoot(start, {
    photos: total,
    take,
    onDone,
    onFail: () => onStop('That photo didn’t save. Try again.'),
  });

  useClip(start, canvasRef, total, shared.lost, onClip);

  // Right after the flash, so that there's time to read the next idea and move.
  const next = Math.min(shots.length, total - 1),
    idea = shots.length < total ? start.ideas[next] : undefined;

  // Once the last photo is taken, nothing here can spoil it.
  const spoiled = !finishing && (camera.state !== 'ready' || !!shared.ending);
  useEffect(() => {
    if (spoiled) onStop();
  }, [spoiled, onStop]);
  useEffect(() => {
    if (finishing) return onTaken();
    const onHide = () => {
      if (document.hidden) onStop('Stopped when you left the page.');
    };
    onHide(); // They may have been away since before it started.
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [finishing, onStop, onTaken]);
  // Nobody touches the screen meanwhile. A long layout outlasts most phones' screen timeout, which would stop it.
  useEffect(() => {
    const lock = navigator.wakeLock?.request('screen').catch(() => null);
    return () => void lock?.then((held) => held?.release());
  }, []);

  return (
    <div className="page booth is-shooting">
      <TopBar title="Photobooth" onBack={onLeave} />
      <main className={`booth-main${start.ideas.length ? ' has-ideas' : ''}`}>
        <ScenePreview
          canvasRef={canvasRef}
          camera={camera}
          cutout={cutout}
          shared={shared}
          scene={sceneFor(start.scene, only ?? next, start.people)}
          people={start.people}
        >
          {/* On both screens, whichever browsers can film. */}
          {start.clip && !finishing && (
            <p className="filming" role="status">
              Filming a short clip, no sound
            </p>
          )}
          {count === 0 && !finishing && <div className="flash" />}
        </ScenePreview>
        {start.ideas.length > 0 && !finishing && (
          <div className="idea" aria-live="polite">
            {idea && (
              <p key={next}>
                {idea.text}
                {idea.half && <span>Just for you. The other one has a different idea</span>}
              </p>
            )}
          </div>
        )}
        <div className="counter" role="timer" aria-live="assertive">
          {finishing ? (
            <p role="status">{only === null ? 'Putting your photos together…' : 'Putting your photo together…'}</p>
          ) : (
            <span key={`${shots.length}-${count}`} className="numeral">
              {count || ''}
            </span>
          )}
        </div>
      </main>
      <Film shots={shots} total={total} only={only} onStop={finishing ? undefined : () => onStop()} />
    </div>
  );
}
