import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type * as Sounds from './sounds';

/** Just enough of React to run a hook again and again, as one component would. */
const react = vi.hoisted(() => {
  let slots: any[] = [],
    at = 0;
  return {
    useRef: (first: unknown) => (slots[at++] ??= { current: first }),
    useEffect: (run: () => void, deps: unknown[]) => {
      const i = at++;
      if (!slots[i] || deps.some((d, n) => !Object.is(d, slots[i][n]))) run();
      slots[i] = deps;
    },
    render: (hooks: () => void) => ((at = 0), hooks()),
    mount: () => (slots = []),
  };
});
vi.mock('react', () => react);

class Store {
  private items = new Map<string, string>();
  getItem = (key: string) => this.items.get(key) ?? null;
  setItem = (key: string, value: string) => void this.items.set(key, value);
}
interface Heard {
  from: number;
  to: number;
  /** Whether it was taken away again before anybody could hear it. */
  cut: () => boolean;
}
let contexts: number, played: Heard[], loudest: number, state: string, resumed: () => Promise<void>;
let page: EventTarget;

class FakeContext {
  currentTime = 0;
  sampleRate = 8000;
  destination = {};
  get state() {
    return state;
  }
  resume = () => resumed();
  constructor() {
    contexts++;
  }
  private param = () => ({
    value: 0,
    setValueAtTime: () => undefined,
    exponentialRampToValueAtTime: (value: number) => void (loudest = Math.max(loudest, value)),
  });
  private node = () => ({
    to: null as any,
    cut: false,
    connect(to: any) {
      return (this.to = to);
    },
    disconnect() {
      this.cut = true;
    },
  });
  private source = () => {
    const heard: Heard = { from: 0, to: 0, cut: () => false };
    const node = {
      ...this.node(),
      frequency: this.param(),
      start: (at: number) => void played.push(Object.assign(heard, { from: at })),
      stop: (at: number) => void (heard.to = at),
    };
    heard.cut = () => {
      for (let next: any = node; next; next = next.to) if (next.cut) return true;
      return false;
    };
    return node;
  };
  createOscillator = this.source;
  createBufferSource = this.source;
  createGain = () => ({ ...this.node(), gain: this.param() });
  createBiquadFilter = () => ({ ...this.node(), frequency: this.param(), Q: this.param() });
  createBuffer = (_: number, length: number) => {
    const data = new Float32Array(length);
    return { getChannelData: () => data };
  };
}

/** A new one of these is the page after a reload. */
async function load(): Promise<typeof Sounds> {
  vi.resetModules();
  page = new EventTarget();
  vi.stubGlobal('addEventListener', page.addEventListener.bind(page));
  return import('./sounds');
}
const click = () => page.dispatchEvent(new Event('pointerdown'));
/** The sounds one of these calls made, well after whatever came before it. */
const during = (act: () => void) => {
  vi.advanceTimersByTime(1000);
  const before = played.length;
  act();
  return played.slice(before).filter((heard) => !heard.cut());
};
const NAMES = ['join', 'start', 'got', 'missed', 'tick', 'end', 'drop', 'shutter'] as const;

beforeEach(() => {
  vi.useFakeTimers();
  contexts = 0;
  played = [];
  loudest = 0;
  state = 'running';
  resumed = async () => undefined;
  react.mount();
  vi.stubGlobal('localStorage', new Store());
  vi.stubGlobal('AudioContext', FakeContext);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('starts at half volume, and keeps what is chosen within limits', async () => {
  let sounds = await load();
  expect(sounds.getVolume()).toBe(0.5);
  sounds.setVolume(0.8);
  expect((await load()).getVolume()).toBe(0.8);
  sounds = await load();
  sounds.setVolume(7);
  expect(sounds.getVolume()).toBe(1);
  sounds.setVolume(-1);
  expect(sounds.getVolume()).toBe(0);
  sounds.setVolume(NaN);
  expect(sounds.getVolume()).toBe(0);
});
it('plays nothing when muted or turned right down, and remembers being muted', async () => {
  let sounds = await load();
  click();
  sounds.setMuted(true);
  expect(during(() => sounds.playSound('got'))).toEqual([]);
  sounds = await load();
  click();
  expect(sounds.isMuted()).toBe(true);
  expect(during(() => sounds.playSound('got'))).toEqual([]);
  sounds.setMuted(false);
  expect(during(() => sounds.playSound('got'))).not.toEqual([]);
  sounds.setVolume(0);
  expect(during(() => sounds.playSound('got'))).toEqual([]);
});
it('makes no audio context before a click or a key', async () => {
  const { playSound } = await load();
  playSound('join');
  expect(contexts).toBe(0);
  page.dispatchEvent(new Event('keydown'));
  playSound('join');
  playSound('got');
  expect(contexts).toBe(1);
});
it('goes by the browser where it says whether there has been a click', async () => {
  const { playSound } = await load();
  vi.stubGlobal('navigator', { userActivation: { hasBeenActive: false } });
  page.dispatchEvent(new Event('keydown')); // Escape doesn’t count.
  playSound('join');
  expect(contexts).toBe(0);
  vi.stubGlobal('navigator', { userActivation: { hasBeenActive: true } });
  expect(during(() => playSound('join'))).not.toEqual([]); // They clicked before this was downloaded.
});
it('keeps every sound short and quiet', async () => {
  const { playSound, setVolume } = await load();
  click();
  setVolume(1);
  for (const name of NAMES) {
    const notes = during(() => playSound(name));
    expect(notes.length, name).toBeGreaterThan(0);
    expect(Math.max(...notes.map((n) => n.to)), name).toBeLessThan(0.6);
  }
  expect(loudest).toBeLessThanOrEqual(0.2);
});
it('plays only the more important of two sounds that would start together', async () => {
  const { playSound } = await load();
  click();
  const notes = (...names: Parameters<typeof playSound>[0][]) => during(() => names.forEach(playSound)).length;
  const end = notes('end');
  expect(notes('drop', 'end')).toBe(end);
  expect(notes('end', 'drop')).toBe(end);
  expect(notes('tick', 'got')).toBe(notes('got'));
  expect(notes('shutter', 'tick')).toBe(notes('shutter'));
  expect(notes('got', 'got')).toBe(notes('got'));
  // A moment later is its own sound.
  const apart = during(() => {
    playSound('end');
    vi.advanceTimersByTime(200);
    playSound('tick');
  });
  expect(apart.length).toBe(end + 1);
});
it('is silently nothing without audio, or without storage', async () => {
  vi.stubGlobal('AudioContext', undefined);
  vi.stubGlobal('localStorage', undefined);
  const { playSound, setVolume, getVolume } = await load();
  expect(() => (click(), playSound('end'))).not.toThrow();
  setVolume(0.3);
  expect(getVolume()).toBe(0.3);
});
it('drops a sound that the browser holds back, rather than playing it later', async () => {
  const { playSound } = await load();
  click();
  state = 'suspended';
  let allow = () => {};
  resumed = () => new Promise<void>((done) => (allow = done));
  playSound('got');
  vi.advanceTimersByTime(5000);
  allow();
  await vi.advanceTimersByTimeAsync(0);
  expect(played).toEqual([]);
  // One that only takes a moment to wake still plays.
  playSound('got');
  allow();
  await vi.advanceTimersByTimeAsync(0);
  expect(played).not.toEqual([]);
  resumed = () => Promise.reject(new Error('blocked'));
  playSound('got');
  await vi.advanceTimersByTimeAsync(0);
});

it('plays when something changes, but never on the first render or after a reload', async () => {
  const { useSoundOn } = await load();
  click();
  const show = (key: unknown) => during(() => react.render(() => useSoundOn('drop', key))).length;
  // Nothing has arrived yet, then what was already there.
  expect([show(undefined), show(null), show(3), show(3)]).toEqual([0, 0, 0, 0]);
  expect([show(4), show(4)]).toEqual([1, 0]);
  // Nor when it is lost for a moment and comes back the same.
  expect([show(null), show(4), show(5)]).toEqual([0, 0, 1]);
});
it('lets a change go by without a sound', async () => {
  const { useSoundOn } = await load();
  click();
  const show = (name: 'end' | null, key: boolean) => during(() => react.render(() => useSoundOn(name, key))).length;
  expect(show(null, false)).toBe(0);
  expect(show('end', true)).toBeGreaterThan(0);
  expect(show(null, false)).toBe(0);
});
it('ticks once for each of the last ten seconds', async () => {
  const { useTick } = await load();
  click();
  const ticks: number[] = [];
  for (const seconds of [undefined, 13, 12, 11, 10, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 1, 0]) {
    if (during(() => react.render(() => useTick(seconds))).length) ticks.push(seconds!);
  }
  expect(ticks).toEqual([10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
});
