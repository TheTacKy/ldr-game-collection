import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { perfEvent, perfSpan } from '../../shared/lib/perf';

export type CameraState = 'off' | 'starting' | 'ready' | 'blocked' | 'missing' | 'busy' | 'insecure';
const REMEMBER = 'ldr-camera';
/** Kept in the tab, so that a reload doesn't turn the camera off. */
const ON = 'ldr-camera-on';

/** Asks the browser, without showing a prompt, how the camera permission stands. */
async function permission(): Promise<PermissionState | null> {
  const done = perfSpan('camera.permission');
  try {
    const state = (await navigator.permissions.query({ name: 'camera' as PermissionName })).state;
    done(state);
    return state;
  } catch {
    done('unsupported');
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

const wasOn = () => {
  try {
    return sessionStorage.getItem(ON) === 'yes';
  } catch {
    return false;
  }
};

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
 * The camera. Nothing asks for it until `start` is called from a click, and from
 * then on it's on wherever it's `allowed`, until `stop`. The video element must
 * stay on the page, so the camera only has to start once.
 */
export function useCamera(allowed: boolean) {
  const [on, setOn] = useState(wasOn);
  /** On for a moment, to make a face. Nobody in the room sees that. */
  const [borrowed, setBorrowed] = useState(false);
  const wanted = allowed && (on || borrowed);
  useEffect(() => {
    try {
      sessionStorage.setItem(ON, on ? 'yes' : 'no');
    } catch {
      /* A reload will turn it off, then. */
    }
  }, [on]);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<CameraState>('off');
  const [attempt, setAttempt] = useState(0);
  const [track, setTrack] = useState<MediaStreamTrack | null>(null);

  useEffect(() => {
    if (!wanted) return;
    let live = true;
    let ended = false;
    let stream: MediaStream | null = null;
    const onEnded = () => {
      if (live) {
        ended = true;
        perfEvent('camera.track_ended');
        setTrack(null);
        setState('busy');
        const video = videoRef.current;
        if (video?.srcObject === stream) video.srcObject = null;
        stop(stream);
      }
    };
    setState('starting');
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setState('insecure');
      // A click or previously granted permission can go directly to getUserMedia.
      // Only query first when we must avoid prompting without a click.
      if (!attempt && !saidYes()) {
        const standing = await permission();
        if (!live) return;
        if (standing !== 'granted') return setState(standing === 'denied' ? 'blocked' : 'off');
      }
      // Let an immediately cancelled effect (including StrictMode replay) finish first.
      await Promise.resolve();
      if (!live) return;
      const requested = perfSpan('camera.get_user_media');
      try {
        const opened = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: 'user', width: { ideal: 1920 }, height: { ideal: 1080 } },
        });
        requested('ready');
        if (!live) return stop(opened);
        stream = opened;
        remember(true);
        opened.getVideoTracks()[0]?.addEventListener('ended', onEnded);
        const video = videoRef.current!;
        video.srcObject = opened;
        const played = perfSpan('camera.video_play');
        try {
          await video.play();
          played('ready');
        } catch (error) {
          played('failed');
          throw error;
        }
        if (live && !ended) {
          setTrack(opened.getVideoTracks()[0] ?? null);
          setState('ready');
        }
      } catch (error) {
        requested('failed');
        stop(stream);
        const why = await reason(error);
        if (live) setState(why);
      }
    })();
    return () => {
      live = false;
      stream?.getVideoTracks().forEach((track) => track.removeEventListener('ended', onEnded));
      stop(stream);
      const video = videoRef.current;
      if (video?.srcObject === stream) video.srcObject = null;
      setTrack(null);
      setState('off');
    };
  }, [wanted, attempt]);

  // Allowing it from the browser's own menu starts the camera straight away.
  useEffect(() => {
    if (!wanted || (state !== 'off' && state !== 'blocked')) return;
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
  }, [state, wanted]);

  const start = useCallback(() => {
    setOn(true);
    setAttempt((n) => n + 1);
  }, []);
  const stopIt = useCallback(() => setOn(false), []);
  const running = state === 'ready' || state === 'starting';
  const borrow = useCallback(() => {
    setBorrowed(true);
    if (!running) setAttempt((n) => n + 1);
  }, [running]);
  /** Turns it off again, unless it was already on. */
  const giveBack = useCallback(() => setBorrowed(false), []);
  return useMemo(
    () => ({
      videoRef,
      state,
      track,
      /** The picture that the room may see. */
      shown: on && state === 'ready' ? track : null,
      start,
      stop: stopIt,
      borrow,
      giveBack,
    }),
    [state, track, on, start, stopIt, borrow, giveBack],
  );
}
export type Camera = ReturnType<typeof useCamera>;
