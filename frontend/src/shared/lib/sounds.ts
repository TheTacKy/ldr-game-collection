import { useEffect, useRef } from 'react';

/** The site’s own sounds: short, soft and made on the spot. The other person’s voice goes its own way. */
export type SoundName = 'join' | 'start' | 'got' | 'missed' | 'tick' | 'end' | 'drop' | 'shutter';

/** Pitch in hertz, when it begins, and how long it rings, both in seconds. */
type Note = [pitch: number, at: number, length: number];
const TUNES: Record<Exclude<SoundName, 'shutter'>, Note[]> = {
  join: [
    [523, 0, 0.25],
    [784, 0.14, 0.4],
  ],
  start: [
    [392, 0, 0.18],
    [523, 0.12, 0.18],
    [659, 0.24, 0.3],
  ],
  got: [
    [659, 0, 0.16],
    [880, 0.1, 0.3],
  ],
  missed: [
    [330, 0, 0.2],
    [262, 0.16, 0.35],
  ],
  tick: [[1047, 0, 0.05]],
  end: [
    [523, 0, 0.2],
    [659, 0.11, 0.2],
    [784, 0.22, 0.35],
  ],
  drop: [[247, 0, 0.14]],
};
/** The loudest a note gets, at full volume. */
const PEAK = 0.2;
const SILENT = 0.0001;
/** Sounds that would start this close together are only noise, so the one that matters most is played. */
const TOGETHER_MS = 100;
const RANK: Record<SoundName, number> = {
  tick: 0,
  drop: 1,
  shutter: 2,
  join: 3,
  start: 4,
  got: 5,
  missed: 5,
  end: 6,
};
/** A sound that would start later than this is no use. */
const TOO_LATE_MS = 300;
const VOLUME = 'sound-volume';
const MUTED = 'sound-muted';

function stored(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // It still holds until the page is closed.
  }
}

const within = (volume: number) => Math.min(1, Math.max(0, volume));
const saved = Number.parseFloat(stored(VOLUME) ?? '');
let volume = Number.isFinite(saved) ? within(saved) : 0.5;
let muted = stored(MUTED) === 'yes';

export const getVolume = () => volume;
export function setVolume(next: number) {
  if (!Number.isFinite(next)) return;
  volume = within(next);
  store(VOLUME, String(volume));
}
export const isMuted = () => muted;
export function setMuted(next: boolean) {
  muted = next;
  store(MUTED, next ? 'yes' : 'no');
}

let context: AudioContext | null = null;
let pressed = false;
/** Browsers only allow sound once somebody has clicked or pressed a key, so there’s no context before then. */
const allowed = () => globalThis.navigator?.userActivation?.hasBeenActive ?? pressed;

// Some browsers only let a press start or wake the sound, so each one does, well before anything is due.
function onPress() {
  pressed = true;
  if (!allowed()) return;
  try {
    context ??= new AudioContext();
    if (context.state !== 'running') context.resume().catch(() => undefined);
  } catch {
    // No sound on this device.
  }
}
if (typeof addEventListener === 'function') {
  for (const type of ['pointerdown', 'pointerup', 'keydown']) addEventListener(type, onPress, { capture: true });
}

/** A gain that swells quickly and dies away, so that nothing clicks or startles. */
function envelope(audio: AudioContext, out: AudioNode, from: number, length: number, peak: number) {
  const gain = audio.createGain();
  gain.gain.setValueAtTime(SILENT, from);
  gain.gain.exponentialRampToValueAtTime(peak, from + Math.min(0.015, length / 4));
  gain.gain.exponentialRampToValueAtTime(SILENT, from + length);
  gain.connect(out);
  return gain;
}

/** Two little bursts of hiss, like a camera opening and closing. */
function shutter(audio: AudioContext, out: AudioNode, peak: number) {
  const noise = audio.createBuffer(1, Math.ceil(audio.sampleRate * 0.06), audio.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  for (const at of [0, 0.09]) {
    const from = audio.currentTime + at,
      source = audio.createBufferSource(),
      filter = audio.createBiquadFilter();
    source.buffer = noise;
    filter.type = 'bandpass';
    filter.frequency.value = 2500;
    filter.Q.value = 0.8;
    source.connect(filter).connect(envelope(audio, out, from, 0.05, peak));
    source.start(from);
    source.stop(from + 0.05);
  }
}

let latest: { rank: number; at: number; out: GainNode } | null = null;

function ring(audio: AudioContext, name: SoundName) {
  const rank = RANK[name],
    at = Date.now();
  if (latest && at - latest.at < TOGETHER_MS) {
    if (rank <= latest.rank) return;
    // Taken away before it has been heard.
    latest.out.disconnect();
  }
  const out = audio.createGain();
  out.connect(audio.destination);
  latest = { rank, at, out };
  const peak = PEAK * volume;
  if (name === 'shutter') return shutter(audio, out, peak);
  // The ticking goes on for a while, so it stays further back.
  const loud = name === 'tick' ? peak / 2 : peak;
  for (const [pitch, at, length] of TUNES[name]) {
    const from = audio.currentTime + at,
      note = audio.createOscillator();
    note.frequency.value = pitch;
    note.connect(envelope(audio, out, from, length, loud));
    note.start(from);
    note.stop(from + length);
  }
}

/** Does nothing where sound is muted, blocked or missing. */
export function playSound(name: SoundName) {
  if (muted || volume === 0 || !allowed()) return;
  try {
    const audio = (context ??= new AudioContext());
    if (audio.state === 'running') return ring(audio, name);
    // A blocked context would hold on to everything, and play it all at once at the next click.
    const asked = Date.now();
    audio
      .resume()
      .then(() => {
        if (Date.now() - asked < TOO_LATE_MS) ring(audio, name);
      })
      .catch(() => undefined);
  } catch {
    // The game goes on without it.
  }
}

/**
 * Plays `name` when `key` changes, but not for what was already there when the page opened or reloaded.
 * `key` is null or undefined until there is something to compare. A null `name` lets the change go by quietly.
 */
export function useSoundOn(name: SoundName | null, key: unknown) {
  const last = useRef<unknown>(null);
  useEffect(() => {
    if (key === null || key === undefined) return;
    if (last.current !== null && !Object.is(last.current, key) && name) playSound(name);
    last.current = key;
  }, [key]);
}

/** A tick for each of the last seconds on a clock, which is ten or `from`. Undefined when no clock is running. */
export function useTick(seconds: number | undefined, from = 10) {
  useSoundOn(seconds !== undefined && seconds >= 1 && seconds <= from ? 'tick' : null, seconds);
}
