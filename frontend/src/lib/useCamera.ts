import { useCallback, useEffect, useRef, useState } from 'react';

export type CameraState = 'starting' | 'ready' | 'blocked' | 'missing' | 'busy' | 'insecure';

function reason(error: unknown): CameraState {
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'blocked';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'missing';
  return 'busy';
}

export function useCamera(open: boolean) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<CameraState>('starting');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!open) return;
    let stream: MediaStream | null = null;
    let live = true;
    const stop = (s: MediaStream | null) => s?.getTracks().forEach((t) => t.stop());
    setState('starting');
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setState('insecure');
      try {
        const opened = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: 'user', width: { ideal: 1920 }, height: { ideal: 1080 } },
        });
        if (!live) return stop(opened);
        stream = opened;
        opened.getVideoTracks()[0]?.addEventListener('ended', () => live && setState('busy'));
        const video = videoRef.current!;
        video.srcObject = opened;
        await video.play();
        if (live) setState('ready');
      } catch (error) {
        if (live) { stop(stream); setState(reason(error)); }
      }
    })();
    return () => { live = false; stop(stream); };
  }, [open, attempt]);

  return { videoRef, state, retry: useCallback(() => setAttempt((n) => n + 1), []) };
}
