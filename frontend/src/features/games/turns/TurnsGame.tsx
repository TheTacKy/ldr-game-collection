import type { ReactNode } from 'react';
import { GameFrame } from '../frame/GameFrame';
import { playersOf } from '../frame/players';
import { useGame } from '../frame/useGame';
import type { GameProps } from '../screens';
import { clock, useClock } from './useClock';

interface Done {
  prompt: string;
  performer: string;
  got: boolean;
}
export interface TurnsState {
  phase: 'choose' | 'ready' | 'play' | 'over';
  mode: 'speed' | 'casual' | null;
  performer: string;
  turn: number;
  /** Null for whoever is guessing: the server doesn't send it to them. */
  prompt: string | null;
  endsAt: number | null;
  left: number;
  score: number;
  last: Done | null;
  history: Done[];
  total: number | null;
  done: number;
}

interface Props<State> extends GameProps {
  name: string;
  /** What the performer does: “acts”, “draws”. */
  verb: { you: string; they: string };
  how: string;
  /** What both look at while a prompt is being played. */
  stage: (state: State, mine: boolean, paused: boolean) => ReactNode;
  /** Something to look back at with each prompt at the end. */
  memento?: (state: State, index: number) => ReactNode;
}

/** One has a secret prompt and the other guesses out loud. They add up one score together. */
export function TurnsGame<State extends TurnsState>(props: Props<State>) {
  const { shared, camera, onLeave, name, verb, how, stage, memento } = props;
  const state = useGame<State>(shared);
  const { me, play, news } = shared;
  const { theirName, paused } = playersOf(news?.people ?? [], me);
  const seconds = useClock(shared, state ?? { endsAt: null, left: 0 });
  const frame = { shared, camera, onLeave, title: name };
  if (!state) return <GameFrame {...frame} status="" busy={false} children={null} />;

  const { phase, mode, performer, turn, prompt, score, last, history, total, done } = state;
  const mine = performer === me;
  const say = (type: string) => play({ type, turn });
  const status =
    phase === 'choose'
      ? 'How do you want to play?'
      : phase === 'over'
        ? `You got ${score} together`
        : phase === 'ready'
          ? mine
            ? `You ${verb.you} next`
            : `${theirName} ${verb.they} next`
          : mine
            ? (prompt ?? '')
            : `What is it? Guess out loud`;
  return (
    <GameFrame
      {...frame}
      status={status}
      busy={phase === 'play' || (phase === 'ready' && done > 0)}
      aside={
        (phase === 'play' || phase === 'ready') && (
          <p className="turns-count">
            {total && `${Math.min(done + 1, total)} of ${total} · `}
            {score} right
            {phase === 'play' && (
              <span className="turns-clock" role="timer" data-low={seconds <= 10 || undefined}>
                {clock(seconds)}
              </span>
            )}
          </p>
        )
      }
    >
      {phase === 'choose' && (
        <div className="turns-modes">
          <button type="button" className="turns-mode" onClick={() => play({ type: 'choose', mode: 'speed' })}>
            <strong>Speed</strong>
            As many as you can in three minutes
          </button>
          <button type="button" className="turns-mode" onClick={() => play({ type: 'choose', mode: 'casual' })}>
            <strong>Casual</strong>
            Eight, with a minute and a half for each
          </button>
          <p className="game-note">{how}</p>
        </div>
      )}
      {phase === 'ready' && (
        <div className="game-card">
          {last && (
            <p className="game-question">
              {last.got ? 'Yes! It was' : 'Time’s up. It was'} “{last.prompt}”
            </p>
          )}
          {mine ? (
            <>
              <p>
                Only you will see what to {verb.you}.{mode === 'speed' && ' You’ll swap over after each one.'}
              </p>
              <button type="button" className="button primary big" onClick={() => say('start')}>
                Start
              </button>
            </>
          ) : (
            <p role="status">Waiting for {theirName} to start…</p>
          )}
        </div>
      )}
      {phase === 'play' && (
        <>
          {stage(state, mine, paused || shared.lost)}
          {mine && (
            <div className="actions">
              <button type="button" className="button primary" onClick={() => say('got')}>
                {theirName} got it
              </button>
              <button type="button" className="button" onClick={() => say('swap')}>
                Swap for another
              </button>
            </div>
          )}
        </>
      )}
      {phase === 'over' && (
        <div className="turns-over">
          <ol className="turns-history" data-pictures={!!memento || undefined}>
            {history.map(({ prompt: was, performer: by, got }, i) => (
              <li key={i}>
                {memento?.(state, i)}
                <strong>{was}</strong>
                <span className="game-note">
                  {by === me ? 'You' : theirName} · {got ? 'got it' : 'missed'}
                </span>
              </li>
            ))}
          </ol>
          <button type="button" className="button primary" onClick={() => play({ type: 'again' })}>
            Play again
          </button>
        </div>
      )}
    </GameFrame>
  );
}
