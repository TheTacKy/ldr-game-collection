import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { CreateRoom } from '../components/CreateRoom';
import { LayoutPicker } from '../components/LayoutPicker';
import { TopBar } from '../components/TopBar';
import { Cutout } from '../lib/cutout';
import { drawSquare, grabSquare, wait } from '../lib/draw';
import { inWords, LAYOUTS, type Layout } from '../lib/layouts';
import type { Room } from '../lib/room';
import { toBlob } from '../lib/strip';
import { useCamera, type CameraState } from '../lib/useCamera';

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

const PROBLEMS: Partial<Record<CameraState, { title: string; fix: string }>> = {
  blocked: { title: 'Your camera is blocked', fix: 'Allow it from the icon beside the web address, then try again.' },
  missing: { title: 'No camera found', fix: 'Connect a camera, then try again.' },
  busy: { title: 'Your camera isn’t responding', fix: 'Close any other app that is using it, then try again.' },
  insecure: { title: 'The camera needs a secure page', fix: 'Open this site with an address that starts with https.' },
};

interface Props { room: Room | null; onRoom: (room: Room) => void; onCancel: () => void; layout: Layout; onLayout: (layout: Layout) => void; onDone: (photos: Blob[]) => void; onLeave: () => void }

export function Booth({ room, onRoom, onCancel, layout, onLayout, onDone, onLeave }: Props) {
  const { videoRef, state, retry } = useCamera();
  const title = room?.title;
  // The room comes after the camera is allowed. Once asked for, it stays up even if the camera drops out.
  const [allowed, setAllowed] = useState(false);
  useEffect(() => { if (state === 'ready') setAllowed(true); }, [state]);
  const sceneRef = useRef<HTMLCanvasElement>(null);
  const cutoutRef = useRef<Cutout | null>(null);
  const runRef = useRef<AbortController | null>(null);
  const [background, setBackground] = useState<string | null>(null);
  const [cutoutState, setCutoutState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [count, setCount] = useState<number | null>(null);
  const [shots, setShots] = useState<string[]>([]);
  const [shooting, setShooting] = useState(false);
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
  useEffect(() => () => runRef.current?.abort(), []);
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
    setNotice(''); setShots([]); setShooting(true);
    try {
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
      if (!run.signal.aborted) setNotice('That photo didn’t save. Please start again.');
      setShots([]); setShooting(false); setCount(null);
    } finally {
      urls.forEach((u) => URL.revokeObjectURL(u));
      if (runRef.current === run) runRef.current = null;
    }
  }

  const problem = PROBLEMS[state];
  const next = Math.min(shots.length + 1, layout.photos);
  return (
    <div className={`page booth${shooting ? ' is-shooting' : ''}`}>
      <TopBar title={title} onTitle={onLeave}><button type="button" className="button small" onClick={onLeave}>Leave</button></TopBar>
      <main className="booth-main">
        <h1 className="sr-only">{title ?? 'Photobooth'}</h1>
        <div className="scene">
          <video ref={videoRef} playsInline muted aria-hidden="true" tabIndex={-1} />
          <canvas ref={sceneRef} width={PREVIEW} height={PREVIEW} role="img" aria-label="Your camera" hidden={state !== 'ready'} />
          {state === 'starting' && <p className="scene-message">Allow your camera to begin</p>}
          {problem && (
            <div className="scene-message" role="alert">
              <h2>{problem.title}</h2><p>{problem.fix}</p>
              <button type="button" className="button" onClick={retry}>Try again</button>
            </div>
          )}
          {count === 0 && <div className="flash" />}
        </div>

        {shooting ? (
          <div className="counter" role="timer" aria-live="assertive">
            <span key={`${shots.length}-${count}`} className="numeral">{count || ''}</span>
          </div>
        ) : (
          <div className="controls">
            <LayoutPicker layouts={LAYOUTS} value={layout} onChange={onLayout} />
            <fieldset className="options" disabled={state !== 'ready'}>
              <legend>Background</legend>
              <label className="choice wide"><input type="radio" name="bg" checked={!background} onChange={() => setBackground(null)} /><span>Your background</span></label>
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
            <button type="button" className="button primary big" disabled={state !== 'ready' || (!!background && !active)} onClick={shoot}>Take {inWords(layout.photos)} photos</button>
          </div>
        )}
      </main>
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
      {allowed && !room && <CreateRoom onCreated={onRoom} onClose={onCancel} />}
    </div>
  );
}
