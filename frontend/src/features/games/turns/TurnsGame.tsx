import type { MouseEvent, ReactNode } from 'react';
import { GameFrame } from '../frame/GameFrame';
import { playersOf } from '../frame/players';
import { useGame } from '../frame/useGame';
import type { GameProps } from '../screens';
import { PackPicker, type ChoiceState } from '../packs/PackPicker';
import { useSpaceBar } from './spaceBar';
import { clock, useClock } from './useClock';
import { clueLine, named, scoreLine } from './words';

interface Dealt {
  prompt: string;
  pack: string;
}
interface Done extends Dealt {
  performer: string;
  got: boolean;
}
export interface TurnsState {
  phase: 'choose' | 'ready' | 'play' | 'over';
  choice: ChoiceState;
  way: string | null;
  clock: 'prompt' | 'game' | 'person' | null;
  performer: string;
  turn: number;
  /** Null for whoever is guessing: the server doesn't send it to them. */
  prompt: string | null;
  /** What the performer may pick from. Empty for whoever is guessing. */
  offer: Dealt[];
  pack: string | null;
  hint: { words: number; letter: string } | null;
  endsAt: number | null;
  left: number;
  score: number;
  /** How many were guessed from each person, by their ids. */
  scores: Record<string, number>;
  last: Done | null;
  history: Done[];
  total: number | null;
  done: number;
  encore: boolean;
}

interface Props<State> extends GameProps {
  name: string;
  /** What the performer does: “acts”, “draws”. */
  verb: { you: string; they: string };
  how: string;
  /** The ways to play it, by their ids on the server. */
  ways: { id: string; name: string; about: string }[];
  /** What both look at while a prompt is being played. */
  stage: (state: State, mine: boolean, paused: boolean) => ReactNode;
  /** Something to look back at with each prompt at the end. */
  memento?: (state: State, index: number) => ReactNode;
  /** The space bar means “got it”, for a performer who isn't sitting at the keyboard. */
  spaceBar?: boolean;
}

/** One has a secret prompt and the other guesses out loud. They add up one score together. */
export function TurnsGame<State extends TurnsState>(props: Props<State>) {
  const { shared, camera, onLeave, name, verb, how, ways, stage, memento, spaceBar } = props;
  const state = useGame<State>(shared);
  const { me, play, news } = shared;
  const { theirName, paused } = playersOf(news?.people ?? [], me);
  const seconds = useClock(shared, state ?? { endsAt: null, left: 0 });
  const guessed = !!spaceBar && state?.phase === 'play' && state.performer === me && !paused && !shared.lost;
  useSpaceBar(guessed, state?.turn, () => play({ type: 'got', turn: state?.turn }));
  const frame = { shared, camera, onLeave, title: name };
  if (!state) return <GameFrame {...frame} status="" busy={false} children={null} />;

  const { phase, choice, way, performer, turn, offer, pack, hint, score, scores, last, history, total, done, encore } =
    state;
  // Each person's own minute, rather than taking turns with every prompt.
  const each = state.clock === 'person';
  const mine = performer === me;
  const say = (type: string, more?: object) => play({ type, turn, ...more });
  const myName = news?.people.find((p) => p.id === me)?.name ?? '';
  const nameIn = (prompt: string, by: string) => named(prompt, by === me ? theirName : myName);
  // A clicked button lets go of the keyboard, or the space bar would press it again.
  const sayAndLetGo = (type: string) => (e: MouseEvent<HTMLButtonElement>) => {
    if (spaceBar && e.detail) e.currentTarget.blur();
    say(type);
  };
  const status =
    phase === 'choose'
      ? 'How do you want to play?'
      : phase === 'over'
        ? `You got ${score} together`
        : phase === 'ready'
          ? mine
            ? `You ${verb.you} ${done ? 'next' : 'first'}`
            : `${theirName} ${verb.they} ${done ? 'next' : 'first'}`
          : mine
            ? nameIn(state.prompt ?? '', me)
            : 'What is it? Guess out loud';
  return (
    <GameFrame
      {...frame}
      status={status}
      busy={phase === 'play' || (phase === 'ready' && done > 0)}
      aside={
        (phase === 'play' || (phase === 'ready' && !each)) && (
          <p className="turns-count">
            {total && `${Math.min(done + 1, total)} of ${total} · `}
            {each ? `${mine ? 'Your' : `${theirName}’s`} minute · ${scores[performer] ?? 0} right` : `${score} right`}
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
        <PackPicker choice={choice} play={play}>
          <div className="turns-modes">
            {ways.map(({ id, name, about }) => (
              <button
                key={id}
                type="button"
                className="turns-mode"
                onClick={() => play({ type: 'begin', way: id, picked: choice.picked })}
              >
                <strong>{name}</strong>
                {about}
              </button>
            ))}
          </div>
          <p className="game-note">{how}</p>
        </PackPicker>
      )}
      {phase === 'ready' && (
        <div className="game-card">
          {last && (
            <p className="game-question">
              {last.got ? 'Yes! It was' : each ? 'Time! It was' : 'It was'} “{nameIn(last.prompt, last.performer)}”
            </p>
          )}
          {each && last && (
            <p>
              That’s {scores[last.performer] ?? 0} from {mine ? `${theirName}’s` : 'your'} minute.{' '}
              {mine ? 'Now it’s your turn.' : `Now it’s ${theirName}’s turn.`}
            </p>
          )}
          {!mine ? (
            <p role="status">
              Waiting for {theirName} to start…{each && ' Guess as many as you can in a minute.'}
            </p>
          ) : offer.length ? (
            <>
              <p>Pick what to {verb.you}. Only you can see these, and the clock starts when you pick.</p>
              <div className="turns-offer">
                {offer.map(({ prompt, pack }, pick) => (
                  <button key={pick} type="button" className="turns-mode" onClick={() => say('start', { pick })}>
                    <strong>{nameIn(prompt, me)}</strong>
                    {pack}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <p>
                Only you will see what to {verb.you}.{way === 'speed' && ' You’ll swap over after each one.'}
                {each && ` Keep going until your minute is up, while ${theirName} guesses.`}
              </p>
              <button type="button" className="button primary big" onClick={() => say('start')}>
                {each ? 'Start my minute' : 'Start'}
              </button>
            </>
          )}
        </div>
      )}
      {phase === 'play' && (
        <>
          <p className="game-note" role="status">
            {clueLine(pack ?? '', hint, mine ? theirName : null)}
            {/* Where the next one comes at once, this is the only place to see what they gave up on. */}
            {state.clock !== 'prompt' && !hint && last && !last.got && last.performer !== me && (
              <> · Last one: “{nameIn(last.prompt, last.performer)}”</>
            )}
          </p>
          {stage(state, mine, paused || shared.lost)}
          {mine && (
            <div className="actions">
              <button type="button" className="button primary" onClick={sayAndLetGo('got')}>
                {theirName} got it{spaceBar && ' (space bar)'}
              </button>
              <button type="button" className="button" onClick={sayAndLetGo('swap')}>
                Swap for another
              </button>
              <button type="button" className="button" disabled={!!hint} onClick={sayAndLetGo('hint')}>
                Give a hint
              </button>
              <button type="button" className="button" onClick={sayAndLetGo('pass')}>
                Tell them
              </button>
            </div>
          )}
        </>
      )}
      {phase === 'over' && (
        <div className="turns-over">
          {each && <p>{scoreLine(scores, me, theirName)}</p>}
          <ol className="turns-history" data-pictures={!!memento || undefined}>
            {history.map(({ prompt: was, performer: by, got }, i) => (
              <li key={i}>
                {memento?.(state, i)}
                <strong>{nameIn(was, by)}</strong>
                <span className="game-note">
                  {by === me ? 'You' : theirName} · {got ? 'got it' : 'missed'}
                </span>
              </li>
            ))}
          </ol>
          <div className="actions">
            {encore && (
              <button type="button" className="button" onClick={() => play({ type: 'encore' })}>
                Two more
              </button>
            )}
            <button type="button" className="button primary" onClick={() => play({ type: 'again' })}>
              Play again
            </button>
          </div>
        </div>
      )}
    </GameFrame>
  );
}
