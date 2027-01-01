import type { Done, TurnsState } from './TurnsGame';

/** What has been played in this game, by number. The server only sends the whole list at the end. */
export function noteFinished(finished: readonly Done[], { done, last }: TurnsState): Done[] {
  const all = finished.slice(0, done);
  if (last && done) all[done - 1] = last;
  return all;
}

/** The game when the other person has gone for good: at its end, wherever it was, with nothing left that needs two. */
export function asEnded<State extends TurnsState>(state: State, finished: readonly Done[]): State {
  const { phase, prompt, performer } = state;
  const history =
    phase === 'over'
      ? state.history
      : [
          // What was played before a reload is unknown. Its place stays, as clips are found by number.
          ...Array.from(finished, (one?: Done) => ({
            prompt: one?.prompt ?? '',
            pack: one?.pack ?? '',
            performer: one?.performer ?? '',
          })),
          ...(phase === 'play' ? [{ prompt: prompt ?? 'Unfinished', pack: '', performer }] : []),
        ];
  return { ...state, phase: 'over', history, encore: false, canOops: false, endsAt: null };
}
