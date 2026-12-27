import { useEffect, useRef } from 'react';
import { BackgroundPicker } from '../components/BackgroundPicker';
import { InviteButton } from '../components/InviteButton';
import { Movers } from '../components/Movers';
import { People } from '../components/People';
import { ScenePreview } from '../components/ScenePreview';
import { TopBar } from '../components/TopBar';
import { nameOf } from '../lib/people';
import type { Room } from '../lib/room';
import type { Ending } from '../lib/roomLine';
import { arrange } from '../lib/scene';
import type { Camera } from '../lib/useCamera';
import type { CutoutHandle } from '../lib/useCutout';
import type { SharedRoom } from '../lib/useRoom';

const ENDINGS: Record<Ending, string> = {
  closed: 'This room is closed.',
  removed: 'The host removed you from this room.',
  replaced: 'This room is open in another tab.',
};

interface Props {
  room: Room;
  shared: SharedRoom;
  camera: Camera;
  cutout: CutoutHandle;
  notice: string;
  onReady: (ready: boolean) => void;
  onHome: () => void;
  onUp?: () => void;
  onLeave: () => void;
}

export function Lobby({ room, shared, camera, cutout, notice, onReady, onHome, onUp, onLeave }: Props) {
  const { lobby, scene, people, me, links, ending } = shared;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const layers = arrange(scene, people),
    on = camera.state === 'ready';
  const preparing = cutout.state === 'loading' && layers.some((l) => l.cut);
  const everybody = lobby?.people ?? [];
  const nameFor = (id: string) => {
    const person = everybody.find((p) => p.id === id);
    return person ? nameOf(person, everybody, me) : 'You';
  };

  const ready = everybody.find((p) => p.id === me)?.ready ?? false;
  const linked =
    !room.seat || (!!lobby && everybody.every((p) => p.id === me || (p.here && links[p.id] === 'connected')));
  const able = on && !preparing && linked;
  // Somebody whose camera or connection drops out must not be counted as ready.
  useEffect(() => {
    if (ready && !able) onReady(false);
  }, [ready, able, onReady]);

  const hint = !on
    ? ''
    : cutout.state === 'failed'
      ? 'This device can’t change backgrounds.'
      : preparing
        ? 'Getting the background ready…'
        : notice;
  return (
    <div className="page booth">
      <TopBar onLeave={onLeave} onUp={onUp} />
      <main className="booth-main">
        <ScenePreview
          canvasRef={canvasRef}
          camera={camera}
          cutout={cutout}
          shared={shared}
          scene={scene}
          people={people}
        >
          {on && people.length > 1 && cutout.state === 'ready' && (
            <Movers
              layers={layers.filter((l) => l.cut)}
              nameOf={nameFor}
              onMove={(place) => shared.changeScene({ place })}
            />
          )}
        </ScenePreview>
        <div className="controls">
          <h1 className="room-title">{room.title}</h1>
          <BackgroundPicker
            scene={scene}
            people={people}
            nameOf={nameFor}
            disabled={!on || !!ending}
            canCut={cutout.state !== 'failed'}
            onChange={shared.changeScene}
          />
          <p className="hint" role="status">
            {hint}
          </p>
          {ending ? (
            <div className="lobby-actions">
              <p role="alert">{ENDINGS[ending]}</p>
              <button type="button" className="button primary big" onClick={onHome}>
                Go to the home page
              </button>
            </div>
          ) : (
            <div className="lobby-actions">
              {lobby && (
                <People
                  people={everybody}
                  me={me}
                  links={links}
                  onRemove={room.host ? (id) => shared.send({ type: 'remove', id }) : undefined}
                />
              )}
              {room.seat && <InviteButton code={room.seat.code} />}
              <button
                type="button"
                className={`button big${ready ? '' : ' primary'}`}
                disabled={!able}
                onClick={() => onReady(!ready)}
              >
                {ready ? 'Undo ready' : 'Ready'}
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
