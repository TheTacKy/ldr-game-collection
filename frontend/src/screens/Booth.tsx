import { useEffect, useRef, useState } from 'react';
import { TopBar } from '../components/TopBar';
import { Cutout } from '../lib/cutout';
import { drawSquare, wait } from '../lib/draw';
import { PHOTO_COUNT } from '../lib/picks';
import { toBlob } from '../lib/strip';
import { useCamera, type CameraState } from '../lib/useCamera';

const PREVIEW = 720;
const MAX_PHOTO = 1200;
const BACKGROUNDS = [
  { name: 'White', colour: '#f7f8f5' },
  { name: 'Yellow', colour: '#ffd24a' },
  { name: 'Blue', colour: '#7db7e0' },
  { name: 'Coral', colour: '#f28b76' },
  { name: 'Green', colour: '#7fbf8d' },
];

const PROBLEMS: Partial<Record<CameraState, { title: string; fix: string }>> = {
  blocked: { title: 'Your camera is blocked', fix: 'Allow the camera for this site from the icon beside the web address, then try again. If you opened this inside a chat app, open it in your browser instead.' },
  missing: { title: 'No camera found', fix: 'Connect a camera, then try again.' },
  busy: { title: 'Your camera isn’t responding', fix: 'Close any other app that is using it, then try again.' },
  insecure: { title: 'The camera needs a secure page', fix: 'Open this site with an address that starts with https.' },
};

export function Booth({ onDone, onLeave }: { onDone: (photos: Blob[]) => void; onLeave: () => void }) {
  const { videoRef, state, retry } = useCamera();
  const sceneRef = useRef<HTMLCanvasElement>(null);
  const cutoutRef = useRef<Cutout | null>(null);
  const runRef = useRef<AbortController | null>(null);
  const [background, setBackground] = useState<string | null>(null);
  const [cutoutState, setCutoutState] = useState<'idle' | 'loading' | 'ready' | 'failed'>('idle');
  const [count, setCount] = useState<number | null>(null);
  const [shots, setShots] = useState<string[]>([]);
  const [shooting, setShooting] = useState(false);
  const [notice, setNotice] = useState('');
  const active = background && cutoutState === 'ready' ? background : null;

  // Load the cut-out model only when someone first asks for a background.
  useEffect(() => {
    if (!background || cutoutState !== 'idle') return;
    setCutoutState('loading');
    Cutout.load().then(
      (cutout) => { cutoutRef.current = cutout; setCutoutState('ready'); },
      () => { setCutoutState('failed'); setBackground(null); },
    );
  }, [background, cutoutState]);

  // Live preview. Slow devices skip frames so the page stays responsive.
  useEffect(() => {
    if (state !== 'ready') return;
    let frame = 0, resume = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const video = videoRef.current, scene = sceneRef.current;
      if (!video || !scene || now < resume) return;
      const began = performance.now();
      if (!drawSquare(video, scene) || !active) return;
      try {
        cutoutRef.current!.apply(scene, active, 'live');
        const took = performance.now() - began;
        resume = took > 24 ? began + took * 1.5 : 0;
      } catch { setCutoutState('failed'); setBackground(null); }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [state, active, videoRef]);

  useEffect(() => {
    const onHide = () => {
      if (document.hidden && runRef.current) { runRef.current.abort(); setNotice('Stopped because you left the page. Start again when you’re ready.'); }
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, []);
  useEffect(() => () => { runRef.current?.abort(); cutoutRef.current?.close(); }, []);
  useEffect(() => { if (state !== 'ready') runRef.current?.abort(); }, [state]);

  async function takePhoto(): Promise<Blob> {
    const video = videoRef.current!;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = Math.min(MAX_PHOTO, video.videoWidth, video.videoHeight);
    if (!drawSquare(video, canvas)) throw new Error('No picture from the camera');
    if (active) cutoutRef.current!.apply(canvas, active, 'photo');
    return toBlob(canvas);
  }

  async function shoot() {
    const run = new AbortController();
    runRef.current = run;
    const blobs: Blob[] = [], urls: string[] = [];
    setNotice(''); setShots([]); setShooting(true);
    try {
      for (let i = 0; i < PHOTO_COUNT; i++) {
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
  const next = Math.min(shots.length + 1, PHOTO_COUNT);
  return (
    <div className={`page booth${shooting ? ' is-shooting' : ''}`}>
      <TopBar><button type="button" className="button small" onClick={onLeave}>Leave</button></TopBar>
      <main className="booth-main">
        <h1 className="sr-only">Photobooth</h1>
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
            <fieldset className="backgrounds" disabled={state !== 'ready'}>
              <legend>Background</legend>
              <label className="choice wide"><input type="radio" name="bg" checked={!background} onChange={() => setBackground(null)} /><span>My room</span></label>
              {BACKGROUNDS.map((b) => (
                <label className="choice" key={b.name} title={b.name}>
                  <input type="radio" name="bg" checked={background === b.colour} disabled={cutoutState === 'failed'} onChange={() => setBackground(b.colour)} />
                  <span className="swatch" style={{ background: b.colour }}><span className="sr-only">{b.name}</span></span>
                </label>
              ))}
            </fieldset>
            <p className="hint" role="status">
              {cutoutState === 'loading' ? 'Getting the background ready…' : cutoutState === 'failed' ? 'Backgrounds don’t work on this device, so we’ll use your room.' : notice}
            </p>
            <button type="button" className="button primary big" disabled={state !== 'ready' || cutoutState === 'loading'} onClick={shoot}>Take six photos</button>
          </div>
        )}
      </main>
      {shooting && (
        <footer className="film">
          <div className="film-status">
            <p>Photo {next} of {PHOTO_COUNT}</p>
            <button type="button" className="button small" onClick={() => runRef.current?.abort()}>Stop</button>
          </div>
          <ol>
            {Array.from({ length: PHOTO_COUNT }, (_, i) => (
              <li key={i} className={i === shots.length ? 'is-next' : ''}>{shots[i] ? <img src={shots[i]} alt={`Photo ${i + 1}, taken`} /> : i + 1}</li>
            ))}
          </ol>
        </footer>
      )}
    </div>
  );
}
