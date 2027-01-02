import { useSoundOn, useTick } from '../../shared/lib/sounds';

// What each game sounds like. All of these go by what both people are sent, so both hear it, and they are null or
// undefined until that has arrived, so that nothing sounds for what was there already.

interface Turns {
  phase: string;
  done: number;
  last: { got: boolean } | null;
  endsAt: number | null;
  /** How long the clock was set to. */
  seconds?: number | null;
}
/** Taking a “got it” back leaves `done` as it was, so it says nothing. */
export function useTurnsSounds(state: Turns | null, seconds: number) {
  const playing = state?.phase === 'play',
    over = state?.phase === 'over';
  useSoundOn(playing ? 'start' : null, state && playing);
  useSoundOn(state?.done && !over ? (state.last?.got ? 'got' : 'missed') : null, state?.done);
  useSoundOn(over ? 'end' : null, state && over);
  // Not while the clock is stopped, so that the same second isn’t ticked twice.
  // Ten seconds of ticking would be a third of a short go.
  useTick(playing && state.endsAt !== null ? seconds : undefined, state?.seconds && state.seconds <= 30 ? 5 : 10);
}

export function useTogetherSounds({ phase, endsAt }: { phase: string; endsAt: number | null }, seconds: number) {
  const drawing = phase === 'draw' || phase === 'squiggle';
  useSoundOn(drawing ? 'start' : null, phase);
  useTick(drawing && endsAt !== null ? seconds : undefined);
}

/** For drawing, where the end is a different screen from the game. */
export function useEndSound(state: { phase: string } | null) {
  const over = state?.phase === 'over';
  useSoundOn(over ? 'end' : null, state && over);
}

/** `back` is whether the last change took a piece out. */
export function useFourSounds(
  state: { phase: string; moves: number; winner: string | null; full: boolean } | null,
  back: boolean,
) {
  const ended = !!state && (!!state.winner || state.full);
  useSoundOn(state?.moves && !back ? 'drop' : null, state?.moves);
  // An empty board just after an ended game is the next round. Taking a winning piece back leaves the rest.
  const choosing = state?.phase === 'choose';
  useSoundOn(ended ? 'end' : state?.moves === 0 && !choosing ? 'start' : null, state && (choosing ? 'choose' : ended));
}

interface Memory {
  phase: string;
  cards: { by: string | null }[];
  up: number[];
}
export function useMemorySounds(state: Memory | null) {
  const found = state?.cards.filter((card) => card.by).length;
  const wrong = state?.up.length === 2;
  useSoundOn(found ? 'got' : null, found);
  useSoundOn(wrong ? 'missed' : null, state && wrong);
  useSoundOn(state?.phase === 'play' ? 'start' : state?.phase === 'over' ? 'end' : null, state?.phase);
}

export function useQuizSounds(state: { phase: string; index: number; right: boolean | null } | null) {
  const { phase, index, right } = state ?? {};
  useSoundOn(
    phase === 'over'
      ? 'end'
      : phase === 'answer' && index === 0
        ? 'start'
        : phase === 'reveal' && right !== null
          ? right
            ? 'got'
            : 'missed'
          : null,
    state && `${index}:${phase}`,
  );
}

export function useCardsSounds(state: { phase: string } | null) {
  const part = state && (state.phase === 'choose' || state.phase === 'over' ? state.phase : 'cards');
  useSoundOn(part === 'cards' ? 'start' : part === 'over' ? 'end' : null, part);
}
