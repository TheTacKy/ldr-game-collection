import { useEffect, useRef } from 'react';
import { BackgroundPicker } from '../scene/BackgroundPicker';
import { Movers } from '../scene/Movers';
import { People } from './People';
import { ScenePreview } from '../scene/ScenePreview';
import { TopBar } from '../../../../shared/ui/TopBar';
import { nameOf } from '../../../room/people';
import type { Ending } from '../../../room/roomLine';
import { arrange, type Scene, type SceneChange } from '../scene/scene';
import type { Camera } from '../../../camera/useCamera';
import type { CutoutHandle } from '../scene/cutout/useCutout';
import type { SharedRoom } from '../../../room/useRoom';

const ENDINGS: Record<Ending, string> = {
  closed: 'This room is closed.',
  removed: 'The host removed you from this room.',
  replaced: 'This room is open in another tab.',
};

interface Props {
  title: string;
  /** Who is ready. */
  ready: string[];
  shared: SharedRoom;
  camera: Camera;
  cutout: CutoutHandle;
  scene: Scene;
  onScene: (change: SceneChange) => void;
  notice: string;
  onReady: (ready: boolean) => void;
  onUp?: () => void;
  onLeave: () => void;
}

export function Lobby({
  title,
  ready: whoIsReady,
  shared,
  camera,
  cutout,
  scene,
  onScene,
  notice,
  onReady,
  onUp,
  onLeave,
}: Props) {
  const { news, people, me, links, ending } = shared;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const layers = arrange(scene, people),
    on = camera.state === 'ready';
  const preparing = cutout.state === 'loading' && layers.some((l) => l.cut);
  const everybody = news?.people ?? [];
  const nameFor = (id: string) => {
    const person = everybody.find((p) => p.id === id);
    return person ? nameOf(person, me) : '';
  };

  const ready = whoIsReady.includes(me);
  const linked = !!news && everybody.every((p) => p.id === me || (p.here && links[p.id] === 'connected'));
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
      <TopBar title="Photobooth" onBack={onLeave} onUp={onUp} />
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
            <Movers layers={layers.filter((l) => l.cut)} nameOf={nameFor} onMove={(place) => onScene({ place })} />
          )}
        </ScenePreview>
        <div className="controls">
          <h1 className="room-title">{title}</h1>
          <BackgroundPicker
            scene={scene}
            people={people}
            nameOf={nameFor}
            disabled={!on || !!ending}
            canCut={cutout.state !== 'failed'}
            onChange={onScene}
          />
          <p className="hint" role="status">
            {hint}
          </p>
          {ending ? (
            <div className="lobby-actions">
              <p role="alert">{ENDINGS[ending]}</p>
              <button type="button" className="button primary big" onClick={onLeave}>
                Go to the home page
              </button>
            </div>
          ) : (
            <div className="lobby-actions">
              <People people={everybody} ready={whoIsReady} me={me} links={links} />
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
