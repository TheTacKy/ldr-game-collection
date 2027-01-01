import { useEffect, useRef, useState } from 'react';
import { IdeasDialog } from '../ideas/IdeasDialog';
import { ideaSummary } from '../ideas/summary';
import type { Booth } from '../messages';
import { BackgroundPicker } from '../scene/BackgroundPicker';
import { Movers } from '../scene/Movers';
import { isLinked } from '../linked';
import { ClipChoice } from './ClipChoice';
import { People } from './People';
import { TimerPicker } from './TimerPicker';
import { ScenePreview } from '../scene/ScenePreview';
import { canRecord } from '../../../../shared/lib/recording';
import { TopBar } from '../../../../shared/ui/TopBar';
import { nameOf } from '../../../room/people';
import { arrange, type Scene, type SceneChange } from '../scene/scene';
import type { Camera } from '../../../camera/useCamera';
import type { CutoutHandle } from '../scene/cutout/useCutout';
import type { SharedRoom } from '../../../room/useRoom';

interface Props {
  title: string;
  booth: Booth | null;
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

export function Lobby({ title, booth, shared, camera, cutout, scene, onScene, notice, onReady, onUp, onLeave }: Props) {
  const { news, people, me, links } = shared;
  const whoIsReady = booth?.ready ?? [];
  const [choosing, setChoosing] = useState(false);
  const [able] = useState(canRecord);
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
  const mayStart = on && !preparing && isLinked(shared);
  // Somebody whose camera or connection drops out must not be counted as ready.
  useEffect(() => {
    if (ready && !mayStart) onReady(false);
  }, [ready, mayStart, onReady]);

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
            disabled={!on}
            canCut={cutout.state !== 'failed'}
            onChange={onScene}
          />
          <div className="inspiration">
            {booth && (
              <>
                <button type="button" className="button small" onClick={() => setChoosing(true)}>
                  Photo ideas
                </button>
                <p aria-live="polite">{ideaSummary(booth.prompts, booth.choice)}</p>
              </>
            )}
          </div>
          {booth && (
            <TimerPicker seconds={booth.timer} onChange={(seconds) => shared.play({ type: 'timer', seconds })} />
          )}
          {booth && <ClipChoice on={booth.clip} able={able} onChange={(on) => shared.play({ type: 'clip', on })} />}
          <p className="hint" role="status">
            {hint}
          </p>
          <div className="lobby-actions">
            <People people={everybody} ready={whoIsReady} me={me} links={links} />
            <button
              type="button"
              className={`button big${ready ? '' : ' primary'}`}
              disabled={!mayStart}
              onClick={() => onReady(!ready)}
            >
              {ready ? 'Undo ready' : 'Ready'}
            </button>
          </div>
        </div>
      </main>
      {booth && choosing && (
        <IdeasDialog
          choice={booth.choice}
          prompts={booth.prompts}
          play={shared.play}
          onClose={() => setChoosing(false)}
        />
      )}
    </div>
  );
}
