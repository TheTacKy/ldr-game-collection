import { useCallback, useEffect, useRef, useState } from 'react';

export type CameraState = 'off' | 'starting' | 'ready' | 'blocked' | 'missing' | 'busy' | 'insecure';
const REMEMBER = 'photobooth-camera';

/** Asks the browser, without showing a prompt, how the camera permission stands. */
async function permission(): Promise<PermissionState | null> {
  try {
    return (await navigator.permissions.query({ name: 'camera' as PermissionName })).state;
  } catch {
    return null;
  }
}
// Only the browser can keep the permission itself. This notes that the person
// has said yes before, so the camera can start without another click from them.
const saidYes = () => {
  try {
    return localStorage.getItem(REMEMBER) === 'yes';
  } catch {
    return false;
  }
};
const remember = (yes: boolean) => {
  try {
    if (yes) localStorage.setItem(REMEMBER, 'yes');
    else localStorage.removeItem(REMEMBER);
  } catch {
    /* Private windows may refuse. */
  }
};

/** Whether it can start now without the browser asking anything. */
export const cameraAllowed = async () => (await permission()) === 'granted';
const stop = (stream: MediaStream | null) => stream?.getTracks().forEach((t) => t.stop());

async function reason(error: unknown): Promise<CameraState> {
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    remember(false);
    // Closing the question isn't a no, so it can simply be asked again.
    return (await permission()) === 'prompt' ? 'off' : 'blocked';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'missing';
  return 'busy';
}

/**
 * The camera, once it's wanted. It starts by itself for someone who has allowed
 * it before; otherwise it stays off until `start` is called from a click. The
 * video element must stay on the page, so the camera only has to start once.
 */
export function useCamera(wanted: boolean) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<CameraState>('starting');
  const [attempt, setAttempt] = useState(0);
  const [track, setTrack] = useState<MediaStreamTrack | null>(null);

  useEffect(() => {
    if (!wanted) return;
    let live = true;
    let stream: MediaStream | null = null;
    const onEnded = () => {
      if (live) setState('busy');
    };
    setState('starting');
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setState('insecure');
      const standing = await permission();
      if (!live) return;
      if (!attempt && standing !== 'granted' && (standing === 'denied' || !saidYes()))
        return setState(standing === 'denied' ? 'blocked' : 'off');
      try {
        const opened = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: 'user', width: { ideal: 1920 }, height: { ideal: 1080 } },
        });
        if (!live) return stop(opened);
        stream = opened;
        remember(true);
        opened.getVideoTracks()[0]?.addEventListener('ended', onEnded);
        const video = videoRef.current!;
        video.srcObject = opened;
        await video.play();
        if (live) {
          setTrack(opened.getVideoTracks()[0] ?? null);
          setState('ready');
        }
      } catch (error) {
        stop(stream);
        const why = await reason(error);
        if (live) setState(why);
      }
    })();
    return () => {
      live = false;
      stop(stream);
      setTrack(null);
      setState('starting');
    };
  }, [wanted, attempt]);

  // Allowing it from the browser's own menu starts the camera straight away.
  useEffect(() => {
    if (state !== 'off' && state !== 'blocked') return;
    let status: PermissionStatus | null = null,
      live = true;
    const onChange = () => {
      if (status?.state === 'granted') setAttempt((n) => n + 1);
    };
    navigator.permissions?.query({ name: 'camera' as PermissionName }).then(
      (s) => {
        if (live) {
          status = s;
          s.addEventListener('change', onChange);
        }
      },
      () => undefined,
    );
    return () => {
      live = false;
      status?.removeEventListener('change', onChange);
    };
  }, [state]);

  return { videoRef, state, track, start: useCallback(() => setAttempt((n) => n + 1), []) };
}
export type Camera = ReturnType<typeof useCamera>;
