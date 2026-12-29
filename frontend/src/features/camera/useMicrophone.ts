import { useCallback, useEffect, useMemo, useState } from 'react';

export type MicState = 'off' | 'starting' | 'on' | 'muted' | 'blocked' | 'missing';
/** Kept in the tab, so that a reload leaves the microphone as it was. */
const KEEP = 'ldr-mic';
type Wish = 'off' | 'on' | 'muted';
const before = (): Wish => {
  try {
    const kept = sessionStorage.getItem(KEEP);
    return kept === 'on' || kept === 'muted' ? kept : 'off';
  } catch {
    return 'off';
  }
};

/** Our microphone. Nothing asks for it until `toggle` is called from a click. */
export function useMicrophone(allowed: boolean) {
  const [wish, setWish] = useState(before);
  const [track, setTrack] = useState<MediaStreamTrack | null>(null);
  const [problem, setProblem] = useState<'blocked' | 'missing' | null>(null);
  const wanted = allowed && wish !== 'off';
  useEffect(() => {
    try {
      sessionStorage.setItem(KEEP, wish);
    } catch {
      /* A reload will turn it off, then. */
    }
  }, [wish]);

  useEffect(() => {
    if (!wanted) return;
    let live = true,
      opened: MediaStream | null = null;
    const end = () => opened?.getTracks().forEach((t) => t.stop());
    const fail = (why: 'blocked' | 'missing') => {
      if (!live) return;
      setProblem(why);
      setWish('off');
    };
    const audio = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
    Promise.resolve(navigator.mediaDevices?.getUserMedia({ audio })).then(
      (stream) => {
        if (!stream) return fail('missing');
        opened = stream;
        if (!live) return end();
        const [found] = stream.getAudioTracks();
        found!.addEventListener('ended', () => fail('missing'));
        setProblem(null);
        setTrack(found!);
      },
      (error: unknown) =>
        fail(error instanceof DOMException && error.name === 'NotAllowedError' ? 'blocked' : 'missing'),
    );
    return () => {
      live = false;
      end();
      setTrack(null);
    };
  }, [wanted]);

  const muted = wish === 'muted';
  useEffect(() => {
    if (track) track.enabled = !muted;
  }, [track, muted]);
  const toggle = useCallback(() => {
    setProblem(null);
    setWish((now) => (now === 'on' ? 'muted' : 'on'));
  }, []);
  const state: MicState = problem ?? (wish === 'off' ? 'off' : !track ? 'starting' : wish);
  const heard = muted ? null : track;
  return useMemo(() => ({ state, toggle, track: heard }), [state, toggle, heard]);
}
export type Microphone = ReturnType<typeof useMicrophone>;
