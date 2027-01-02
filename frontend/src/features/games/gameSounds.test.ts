import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type * as GameSounds from './gameSounds';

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

/** Which sound a set of pitches is. */
const NAMES: Record<string, string> = {
  '523,784': 'join',
  '392,523,659': 'start',
  '659,880': 'got',
  '330,262': 'missed',
  '1047': 'tick',
  '523,659,784': 'end',
  '247': 'drop',
};
/** One for each sound made: what it rang, and whether it was taken away again. */
let outputs: { pitches: number[]; cut: boolean }[];

class FakeContext {
  currentTime = 0;
  state = 'running';
  destination = {};
  private param = () => ({
    value: 0,
    setValueAtTime: () => undefined,
    exponentialRampToValueAtTime: () => undefined,
  });
  createGain = () => {
    const gain = {
      gain: this.param(),
      pitches: [] as number[],
      cut: false,
      to: null as any,
      connect: (to: any) => {
        if (to === this.destination) outputs.push(gain);
        gain.to = to;
      },
      disconnect: () => void (gain.cut = true),
    };
    return gain;
  };
  createOscillator = () => {
    const frequency = { value: 0 };
    let envelope: any;
    return {
      frequency,
      connect: (to: any) => (envelope = to),
      start: () => void envelope.to.pitches.push(frequency.value),
      stop: () => undefined,
    };
  };
}

let games: typeof GameSounds;
beforeEach(async () => {
  vi.useFakeTimers();
  outputs = [];
  react.mount();
  vi.stubGlobal('AudioContext', FakeContext);
  vi.stubGlobal('navigator', { userActivation: { hasBeenActive: true } });
  vi.resetModules();
  games = await import('./gameSounds');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Shows a screen one state, and says what was heard. */
function show(hooks: () => void) {
  vi.advanceTimersByTime(1000);
  const before = outputs.length;
  react.render(hooks);
  return outputs
    .slice(before)
    .filter((o) => !o.cut)
    .map((o) => NAMES[o.pitches.join()])
    .join(' ');
}
/** What each state in turn sounds like, one word for each, or “-” for quiet. */
const heard = <State>(use: (state: State) => void, states: State[]) => states.map((s) => show(() => use(s)) || '-');

it('turns: start, got or missed once, nothing for a take-back, and the end alone', () => {
  const turn = (phase: 'choose' | 'ready' | 'play' | 'over', done = 0, got = false) => ({
    phase,
    done,
    last: done ? { got } : null,
    endsAt: phase === 'play' ? 1 : null,
  });
  const states = [
    null,
    turn('choose'),
    turn('ready'),
    turn('play'),
    turn('ready', 1, true),
    turn('ready', 1, false), // Taken back.
    turn('play', 1, false),
    turn('play', 2, true), // The next comes at once.
    turn('play', 2, false), // Taken back.
    turn('over', 3, true),
    turn('over', 3, false),
  ];
  expect(heard((s: (typeof states)[number]) => games.useTurnsSounds(s, 60), states).join(' ')).toBe(
    '- - - start got - start got - end -',
  );
});
it('turns: ticks only while the clock runs, so not again after a pause, and nothing after a reload', () => {
  const at = (seconds: number, running = true) => ({ seconds, running });
  const use = ({ seconds, running }: ReturnType<typeof at>) =>
    games.useTurnsSounds({ phase: 'play', done: 0, last: null, endsAt: running ? 1 : null }, seconds);
  expect(heard(use, [at(6), at(5), at(5, false), at(5), at(4)]).join(' ')).toBe('- tick - - tick');
});
it('turns: a 30 second go ticks for its last 5 seconds, and longer ones for 10', () => {
  const ticks = (seconds: number) => {
    react.mount();
    const use = (left: number) =>
      games.useTurnsSounds({ phase: 'play', done: 0, last: null, endsAt: 1, seconds }, left);
    return heard(use, [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]).filter((sound) => sound === 'tick').length;
  };
  expect([30, 60, 90, 180].map(ticks)).toEqual([5, 10, 10, 10]);
});
it('drawing together: start for each thing to draw, and ticks', () => {
  const at = (phase: string, seconds = 90) => ({ phase, seconds });
  const use = ({ phase, seconds }: ReturnType<typeof at>) =>
    games.useTogetherSounds({ phase, endsAt: phase === 'ready' || phase === 'show' ? null : 1 }, seconds);
  const states = [at('ready'), at('squiggle'), at('draw'), at('draw', 10), at('show', 0)];
  expect(heard(use, states).join(' ')).toBe('- start start tick -');
});
it('drawing: the end, but not for one already there', () => {
  const use = (s: { phase: string } | null) => games.useEndSound(s);
  expect(heard(use, [null, { phase: 'play' }, { phase: 'over' }, { phase: 'over' }]).join(' ')).toBe('- - end -');
  react.mount();
  expect(heard(use, [null, { phase: 'over' }]).join(' ')).toBe('- -');
});
it('four in a row: a drop for each piece, quiet when one is taken back', () => {
  const at = (moves: number, winner: string | null = null, back = false, phase = 'play') =>
    ({ phase, moves, winner, full: false, back }); // prettier-ignore
  const use = (s: ReturnType<typeof at> | null) => games.useFourSounds(s, !!s?.back);
  const choose = at(0, null, false, 'choose');
  const states = [
    null,
    choose,
    at(0),
    at(1),
    at(0, null, true), // The only piece, taken back.
    at(1),
    at(7, 'me'),
    at(6, null, true), // The winning piece, taken back.
    at(7, 'me'),
    at(0, null, true), // Play again.
    at(1),
  ];
  expect(heard(use, states).join(' ')).toBe('- - start drop - drop end - end start drop');
  react.mount();
  expect(heard(use, [null, at(5), at(5)]).join(' ')).toBe('- - -');
  react.mount();
  // Changing the board after a game is quiet, until the next one starts.
  expect(heard(use, [null, at(7, 'me'), choose, at(0)]).join(' ')).toBe('- - - start');
});
it('memory: got and missed once each, quiet when cards turn back', () => {
  const at = (phase: string, found = 0, up = 0) => ({
    phase,
    up: Array<number>(up).fill(0),
    cards: Array.from({ length: 4 }, (_, i) => ({ by: i < found ? 'me' : null })),
  });
  const use = (s: ReturnType<typeof at> | null) => games.useMemorySounds(s);
  const states = [
    null,
    { ...at('choose'), cards: [] },
    at('play'),
    at('play', 0, 1),
    at('play', 0, 2),
    at('play', 0, 2), // One has had their look.
    at('play'),
    at('play', 2),
    at('keep', 4),
    at('over', 4),
    at('play'),
  ];
  expect(heard(use, states).join(' ')).toBe('- - start - missed - - got got end start');
  react.mount();
  expect(heard(use, [null, at('play', 2, 2)]).join(' ')).toBe('- -');
});
it('quiz: start, how each guess went, and the end', () => {
  const at = (phase: string, index: number, right: boolean | null = null) => ({ phase, index, right });
  const use = (s: ReturnType<typeof at> | null) => games.useQuizSounds(s);
  const states = [
    null,
    at('choose', 0),
    at('answer', 0),
    at('answer', 0), // Skipped.
    at('mark', 0),
    at('reveal', 0, true),
    at('answer', 1),
    at('reveal', 1), // About both.
    at('answer', 2),
    at('mark', 2),
    at('reveal', 2, false),
    at('over', 3),
    at('answer', 0),
  ];
  expect(heard(use, states).join(' ')).toBe('- - start - - got - - - - missed end start');
});
it('question cards: a start when the cards come out, and an end', () => {
  const use = (s: { phase: string } | null) => games.useCardsSounds(s);
  const states = [null, 'choose', 'pick', 'answer', 'pick', 'last', 'over', 'pick', 'choose'].map((phase) =>
    phase ? { phase } : null,
  );
  expect(heard(use, states).join(' ')).toBe('- - start - - - end start -');
});
