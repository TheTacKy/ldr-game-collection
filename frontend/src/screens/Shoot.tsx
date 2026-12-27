import { useEffect, useRef } from 'react';
import { Film } from '../components/Film';
import { ScenePreview } from '../components/ScenePreview';
import { TopBar } from '../components/TopBar';
import { makeCanvas } from '../lib/draw';
import { layoutOf } from '../lib/layouts';
import { combine, takePhoto } from '../lib/photo';
import type { Start } from '../lib/room';
import type { Camera } from '../lib/useCamera';
import type { CutoutHandle } from '../lib/useCutout';
import type { SharedRoom } from '../lib/useRoom';
import { useShoot } from '../lib/useShoot';

const THUMBNAIL = 156;

interface Props {
  start: Start;
  shared: SharedRoom;
  camera: Camera;
  cutout: CutoutHandle;
  onDone: (photos: Blob[]) => void;
  onStop: (notice?: string) => void;
  /** Every photo is taken. From now on nobody can stop it. */
  onTaken: () => void;
  onLeave: () => void;
}

export function Shoot({ start, shared, camera, cutout, onDone, onStop, onTaken, onLeave }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const total = layoutOf(start.strip.layout).photos;

  function thumbnail() {
    const small = makeCanvas(THUMBNAIL);
    small.getContext('2d')!.drawImage(canvasRef.current!, 0, 0, THUMBNAIL, THUMBNAIL);
    return small.toDataURL('image/jpeg', 0.8);
  }
  async function take(index: number, signal: AbortSignal) {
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
          start.scene,
          cutout.state === 'ready' ? cutout.ref.current : null,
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

  return (
    <div className="page booth is-shooting">
      <TopBar onLeave={onLeave} />
      <main className="booth-main">
        <ScenePreview
          canvasRef={canvasRef}
          camera={camera}
          cutout={cutout}
          shared={shared}
          scene={start.scene}
          people={start.people}
        >
          {count === 0 && !finishing && <div key={shots.length} className="flash" />}
        </ScenePreview>
        <div className="counter" role="timer" aria-live="assertive">
          {finishing ? (
            <p role="status">Putting your photos together…</p>
          ) : (
            <span key={`${shots.length}-${count}`} className="numeral">
              {count || ''}
            </span>
          )}
        </div>
      </main>
      <Film shots={shots} total={total} onStop={finishing ? undefined : () => onStop()} />
    </div>
  );
}
