import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { ChooseLayout } from '../components/ChooseLayout';
import { CreateRoom, type Draft } from '../components/CreateRoom';
import { JoinRoom } from '../components/JoinRoom';
import { InviteButton, LobbyPeople } from '../components/LobbyPeople';
import { StepButton } from '../components/StepButton';
import { TopBar } from '../components/TopBar';
import { Cutout } from '../lib/cutout';
import { drawSquare, grabSquare, wait } from '../lib/draw';
import type { Layout } from '../lib/layouts';
import type { Lobby, Room } from '../lib/room';
import { toBlob } from '../lib/strip';
import { cameraAllowed, cameraIsOn, useCamera, type CameraState } from '../lib/useCamera';

const PREVIEW = 720;
const MAX_PHOTO = 1200;
/** Cameras send about 30 pictures a second, so working faster only wastes power. */
const FRAME_MS = 1000 / 31;
const BACKGROUNDS = [
  { name: 'White', colour: '#f7f7f6' },
  { name: 'Mist', colour: '#cdd3d5' },
  { name: 'Stone', colour: '#b9b2a7' },
  { name: 'Slate', colour: '#6d7880' },
  { name: 'Charcoal', colour: '#2a2d30' },
];

const GONE = 'gone';

const PROBLEMS: Partial<Record<CameraState, { title: string; fix: string }>> = {
  blocked: { title: 'Your camera is blocked', fix: 'Allow it from the icon beside the web address, then try again.' },
  missing: { title: 'No camera found', fix: 'Connect a camera, then try again.' },
  busy: { title: 'Your camera isn’t responding', fix: 'Close any other app that is using it, then try again.' },
  insecure: { title: 'The camera needs a secure page', fix: 'Open this site with an address that starts with https.' },
};

export type Stage = 'create' | 'layout' | 'lobby' | 'shoot';
/** Long enough for the slide to finish before the countdown begins. */
const SETTLE_MS = 1100;

interface Props {
  draft: RefObject<Draft>;
  stage: Stage; room: Room | null; invite: string | null; lobby: Lobby | null; ready: boolean; closed: boolean;
  onUp?: () => void; onDown: () => void;
  onRoom: (room: Room) => void; onHome: () => void; onReady: (ready: boolean) => void; onStop: () => void;
  layout: Layout; onLayout: (layout: Layout) => void; onDone: (photos: Blob[]) => void; onLeave: () => void;
}

export function Booth({ draft, stage, room, invite, lobby, ready, closed, onUp, onDown, onRoom, onHome, onReady, onStop, layout, onLayout, onDone, onLeave }: Props) {
  // The camera waits for the lobby, where people can see why it's needed.
  // Someone who has already allowed it gets a head start while choosing a layout.
  const [wanted, setWanted] = useState(cameraIsOn);
  useEffect(() => {
    if (stage === 'create') return;
    if (stage !== 'layout') return setWanted(true);
    let live = true;
    void cameraAllowed().then((yes) => { if (live && yes) setWanted(true); });
    return () => { live = false; };
  }, [stage]);
  const { videoRef, state, start } = useCamera(wanted);
  const [valid, setValid] = useState(false);
  const sceneRef = useRef<HTMLCanvasElement>(null);
  const cutoutRef = useRef<Cutout | null>(null);
  const runRef = useRef<AbortController | null>(null);
  const [background, setBackground] = useState<string | null>(null);
  const [cutoutState, setCutoutState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [count, setCount] = useState<number | null>(null);
  const [shots, setShots] = useState<string[]>([]);
  const [notice, setNotice] = useState('');
  const active = background && cutoutState === 'ready' ? background : null;

  // Get the cut-out ready in the background as soon as the camera is on, so
  // choosing a background is instant.
  useEffect(() => {
    if (state !== 'ready') return;
    let cutout: Cutout;
    const fail = () => { setCutoutState('failed'); setBackground(null); };
    try { cutout = new Cutout(); } catch { return fail(); }
    cutoutRef.current = cutout;
    setCutoutState('loading');
    cutout.load().then(() => cutoutRef.current === cutout && setCutoutState('ready'), () => cutoutRef.current === cutout && fail());
    return () => { if (cutoutRef.current === cutout) cutoutRef.current = null; cutout.close(); };
  }, [state]);

  // Live preview. The worker handles one frame at a time, so a slow device
  // shows fewer frames but the page itself never waits.
  useEffect(() => {
    if (state !== 'ready') return;
    let frame = 0, last = 0, busy = false, live = true;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const video = videoRef.current, scene = sceneRef.current, cutout = cutoutRef.current;
      if (!video || !scene || busy || now - last < FRAME_MS) return;
      last = now;
      if (!active || !cutout) { drawSquare(video, scene); return; }
      busy = true;
      grabSquare(video, PREVIEW)
        .then((picture) => cutout.live(picture, active))
        .then((result) => { if (live) scene.getContext('2d')!.drawImage(result, 0, 0); result.close(); })
        .catch(() => { if (live && cutoutRef.current === cutout) { setCutoutState('failed'); setBackground(null); } })
        .finally(() => { busy = false; });
    };
    frame = requestAnimationFrame(tick);
    return () => { live = false; cancelAnimationFrame(frame); };
  }, [state, active, videoRef]);

  useEffect(() => {
    const onHide = () => {
      if (document.hidden && runRef.current) { runRef.current.abort(); setNotice('Stopped when you left the page.'); }
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, []);
  useEffect(() => { if (state !== 'ready') runRef.current?.abort(); }, [state]);

  async function takePhoto(): Promise<Blob> {
    const video = videoRef.current!;
    const size = Math.min(MAX_PHOTO, video.videoWidth, video.videoHeight);
    if (!size) throw new Error('No picture from the camera');
    if (active && cutoutRef.current) return cutoutRef.current.photo(await grabSquare(video, size), active);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    drawSquare(video, canvas);
    return toBlob(canvas);
  }

  async function shoot() {
    const run = new AbortController();
    runRef.current = run;
    const blobs: Blob[] = [], urls: string[] = [];
    setNotice(''); setShots([]); setCount(null);
    try {
      await wait(SETTLE_MS, run.signal);
      for (let i = 0; i < layout.photos; i++) {
        for (let n = 3; n > 0; n--) { setCount(n); await wait(1000, run.signal); }
        setCount(0);
        blobs.push(await takePhoto());
        run.signal.throwIfAborted();
        urls.push(URL.createObjectURL(blobs[i]!));
        setShots([...urls]);
        await wait(900, run.signal);
      }
      onDone(blobs);
    } catch {
      // Leaving the page altogether is not a stop.
      if (run.signal.reason === GONE) return;
      if (!run.signal.aborted) setNotice('That photo didn’t save. Try again.');
      onStop();
    } finally {
      urls.forEach((u) => URL.revokeObjectURL(u));
      if (runRef.current === run) runRef.current = null;
    }
  }

  useEffect(() => {
    if (stage !== 'shoot') return;
    void shoot();
    return () => runRef.current?.abort(GONE);
  }, [stage]);
  // A camera that drops out while waiting must not be counted as ready.
  const able = state === 'ready' && (!background || !!active);
  useEffect(() => { if (ready && !able) onReady(false); }, [ready, able, onReady]);

  const shooting = stage === 'shoot';
  const problem = PROBLEMS[state];
  const next = Math.min(shots.length + 1, layout.photos);
  const cameraMessage = problem ? (
    <div className="scene-message" role="alert">
      <h2>{problem.title}</h2><p>{problem.fix}</p>
      <button type="button" className="button" onClick={start}>Try again</button>
    </div>
  ) : state === 'off' ? (
    <div className="scene-message"><button type="button" className="button primary big" onClick={start}>Allow camera</button></div>
  ) : state === 'starting' && <p className="scene-message" role="status">Starting your camera…</p>;

  return (
    <div className={`page booth${shooting ? ' is-shooting' : ''}`}>
      <TopBar onTitle={onLeave} onUp={onUp}><button type="button" className="button small" onClick={onLeave}>Leave</button></TopBar>
      <video ref={videoRef} className="camera" playsInline muted aria-hidden="true" tabIndex={-1} />
      {stage === 'create' ? (
        <main className="room-main">
          <div className="room">
            {invite && !room ? <JoinRoom id={invite} onJoined={onRoom} onClose={onHome} /> : <CreateRoom draft={draft} made={room} company={(lobby?.people.length ?? 0) > 1} onValid={setValid} onCreated={onRoom} />}
          </div>
        </main>
      ) : stage === 'layout' ? (
        <ChooseLayout title={room?.title ?? ''} layout={layout} onLayout={onLayout} onNext={onDown} />
      ) : (
        <main className="booth-main">
          <div className="scene">
            <canvas ref={sceneRef} width={PREVIEW} height={PREVIEW} role="img" aria-label="Your camera" hidden={state !== 'ready'} />
            {cameraMessage}
            {shooting && count === 0 && <div className="flash" />}
          </div>
          {shooting ? (
            <div className="counter" role="timer" aria-live="assertive">
              <span key={`${shots.length}-${count}`} className="numeral">{count || ''}</span>
            </div>
          ) : (
            <div className="controls">
              <h1 className="room-title">{room?.title}</h1>
              <p className="lobby-layout">Layout <span className="legend-value">{layout.name}</span></p>
              <fieldset className="options" disabled={state !== 'ready'}>
                <legend>Background</legend>
                <label className="choice" title="Original">
                  <input type="radio" name="bg" checked={!background} onChange={() => setBackground(null)} />
                  <span className="swatch hatched"><span className="sr-only">Original</span></span>
                </label>
                {BACKGROUNDS.map((b) => (
                  <label className="choice" key={b.name} title={b.name}>
                    <input type="radio" name="bg" checked={background === b.colour} disabled={cutoutState === 'failed'} onChange={() => setBackground(b.colour)} />
                    <span className="swatch" style={{ background: b.colour }}><span className="sr-only">{b.name}</span></span>
                  </label>
                ))}
              </fieldset>
              <p className="hint" role="status">
                {cutoutState === 'failed' ? 'This device can’t change backgrounds.' : background && !active ? 'Getting the background ready…' : notice}
              </p>
              <div className="lobby-actions">
                {closed ? (
                  <>
                    <p role="alert">This room is closed.</p>
                    <button type="button" className="button primary big" onClick={onHome}>Go to the home page</button>
                  </>
                ) : (
                  <>
                    {room?.hosted && lobby && <LobbyPeople people={lobby.people} />}
                    {room?.hosted && <InviteButton id={room.hosted.id} />}
                    <button type="button" className={`button big${ready ? '' : ' primary'}`} disabled={!able} onClick={() => onReady(!ready)}>{ready ? 'Undo ready' : 'Ready'}</button>
                  </>
                )}
              </div>
            </div>
          )}
        </main>
      )}
      {(stage === 'layout' || (stage === 'create' && !invite && valid)) && <StepButton direction="down" onStep={onDown} />}
      {shooting && (
        <footer className="film" style={{ '--photos': layout.photos } as CSSProperties}>
          <div className="film-status">
            <p>Photo {next} of {layout.photos}</p>
            <button type="button" className="button small" onClick={() => runRef.current?.abort()}>Stop</button>
          </div>
          <ol>
            {Array.from({ length: layout.photos }, (_, i) => (
              <li key={i} className={i === shots.length ? 'is-next' : ''}>{shots[i] ? <img src={shots[i]} alt={`Photo ${i + 1}, taken`} /> : i + 1}</li>
            ))}
          </ol>
        </footer>
      )}
    </div>
  );
}
