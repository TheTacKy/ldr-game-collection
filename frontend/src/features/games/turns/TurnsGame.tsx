import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { LeaveToast } from '../../../shared/ui/LeaveToast';
import { GameFrame } from '../frame/GameFrame';
import { playersOf } from '../frame/players';
import { useGame } from '../frame/useGame';
import { useTurnsSounds } from '../gameSounds';
import type { GameProps } from '../screens';
import { PackPicker, type ChoiceState } from '../packs/PackPicker';
import { asEnded, noteFinished } from './ended';
import { MicNote } from './MicNote';
import { useSpaceBar } from './spaceBar';
import { clock, useClock } from './useClock';
import { clueLine, named, outcome, scoreLine, span } from './words';

interface Dealt {
  prompt: string;
  pack: string;
}
export interface Done extends Dealt {
  performer: string;
  got: boolean;
}
export interface TurnsState {
  phase: 'choose' | 'ready' | 'play' | 'over';
  choice: ChoiceState;
  way: string | null;
  clock: 'prompt' | 'game' | 'person' | null;
  /** How long the clock was set to. */
  seconds: number | null;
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
  /** Whether this person performed the last one and may say it wasn’t guessed after all. */
  canOops: boolean;
  /** What that one was. It isn’t the last where the time ran out on another since. */
  oopsPrompt: string | null;
  /** `got` is missing where that isn't certain. */
  history: (Omit<Done, 'got'> & { got?: boolean })[];
  total: number | null;
  done: number;
  encore: boolean;
}

export interface WayWords {
  id: string;
  /** The words may depend on the length. */
  name: string | ((seconds: number) => string);
  about: string | ((seconds: number) => string);
  /** The usual length of a go in seconds, where another can be picked. */
  seconds?: number;
}
const LENGTHS = [30, 60, 90];

interface Props<State> extends GameProps {
  name: string;
  /** What the performer does: “acts”, “draws”. */
  verb: { you: string; they: string };
  how: string;
  /** The ways to play it, by their ids on the server. */
  ways: WayWords[];
  /** What both look at while a prompt is being played. */
  stage: (state: State, mine: boolean, paused: boolean) => ReactNode;
  /** Something to look back at with each prompt at the end. */
  memento?: (state: State, index: number) => ReactNode;
  /** Shown under the cameras. */
  underCameras?: ReactNode;
  /** What would be lost with the game, even once it's over, as a sentence. */
  atStake?: string;
  /** The space bar means “got it”, for a performer who isn't sitting at the keyboard. */
  spaceBar?: boolean;
  /** The performer doesn't speak, so their mic may be off. */
  silent?: boolean;
}

/** One has a secret prompt and the other guesses out loud. They add up one score together. */
export function TurnsGame<State extends TurnsState>(props: Props<State>) {
  const { shared, camera, onLeave, name, verb, how, ways, stage, memento, spaceBar, atStake, over } = props;
  const live = useGame<State>(shared);
  const finished = useRef<Done[]>([]);
  useEffect(() => {
    if (live) finished.current = noteFinished(finished.current, live);
  }, [live]);
  const state = useMemo(() => (live && over ? asEnded(live, finished.current) : live), [live, over]);
  /** The lengths picked here, by way. Whoever presses a way decides. */
  const [lengths, setLengths] = useState<Record<string, number>>({});
  /** The turn in which they asked to play again, while there's something to lose. */
  const [restarting, setRestarting] = useState<number | null>(null);
  const stay = useCallback(() => setRestarting(null), []);
  const { play, news } = shared;
  const now = playersOf(news?.people ?? [], shared.me);
  // The other person may be gone by the time these are needed.
  const [then] = useState(() => ({
    me: shared.me,
    myName: news?.people.find((p) => p.id === shared.me)?.name ?? '',
    theirName: now.theirName,
  }));
  const { me, myName, theirName } = then;
  const stopped = !over && (now.paused || shared.lost);
  const remaining = useClock(shared, state ?? { endsAt: null, left: 0 });
  const guessed = !!spaceBar && state?.phase === 'play' && state.performer === me && !stopped;
  useSpaceBar(guessed, state?.turn, () => play({ type: 'got', turn: state?.turn }));
  useTurnsSounds(over ? null : state, remaining);
  const frame = { shared, camera, onLeave, over, title: name };
  if (!state) return <GameFrame {...frame} status="" busy={false} children={null} />;

  const { phase, choice, way, performer, turn, offer, pack, hint, score, scores, last, history, total, done, encore } =
    state;
  const length = state.seconds ?? 60;
  // Each person's own go, rather than taking turns with every prompt.
  const each = state.clock === 'person';
  const mine = performer === me;
  const say = (type: string, more?: object) => play({ type, turn, ...more });
  const nameIn = (prompt: string, by: string) => named(prompt, by === me ? theirName : myName);
  const canOops = state.canOops && last;
  const oopsName = canOops ? nameIn(state.oopsPrompt!, me) : '';
  // A clicked button lets go of the keyboard, or the space bar would press it again.
  const sayAndLetGo = (type: string) => (e: MouseEvent<HTMLButtonElement>) => {
    if (spaceBar && e.detail) e.currentTarget.blur();
    say(type);
  };
  const oopsButton = (
    <button type="button" className="button small" disabled={stopped} onClick={sayAndLetGo('oops')}>
      Not that one
    </button>
  );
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
      busy={phase === 'play' || (phase === 'ready' && done > 0) || !!atStake}
      atStake={atStake}
      looking={phase === 'over'}
      question={
        phase === 'over' &&
        atStake &&
        restarting === turn && (
          <LeaveToast
            title="Play again?"
            text={atStake}
            action="Play again"
            disabled={stopped}
            onStay={stay}
            onLeave={() => {
              stay();
              play({ type: 'again' });
            }}
          />
        )
      }
      underCameras={
        <>
          {phase === 'play' && <MicNote shared={shared} silent={props.silent && mine} />}
          {props.underCameras}
        </>
      }
      aside={
        (phase === 'play' || (phase === 'ready' && !each)) && (
          <p className="turns-count">
            {total && `${Math.min(done + 1, total)} of ${total} · `}
            {each
              ? `${mine ? 'Your' : `${theirName}’s`} ${span(length)} · ${scores[performer] ?? 0} right`
              : `${score} right`}
            {phase === 'play' && (
              <span className="turns-clock" role="timer" data-low={remaining <= 10 || undefined}>
                {clock(remaining)}
              </span>
            )}
          </p>
        )
      }
    >
      {phase === 'choose' && (
        <PackPicker choice={choice} play={play}>
          <div className="turns-modes">
            {ways.map(({ id, name, about, seconds: usual }) => {
              const picked = lengths[id] ?? usual;
              const words = (text: WayWords['name']) => (typeof text === 'string' ? text : text(picked!));
              return (
                <div key={id} className="turns-way">
                  <button
                    type="button"
                    className="turns-mode"
                    onClick={() => play({ type: 'begin', way: id, picked: choice.picked, seconds: picked })}
                  >
                    <strong>{words(name)}</strong>
                    {words(about)}
                  </button>
                  {usual && (
                    <fieldset className="options turns-lengths" aria-label={`Seconds for “${words(name)}”`}>
                      {LENGTHS.map((n) => (
                        <label className="choice" key={n}>
                          <input
                            type="radio"
                            name={`seconds-${id}`}
                            aria-label={`${n} seconds`}
                            checked={picked === n}
                            onChange={() => setLengths({ ...lengths, [id]: n })}
                          />
                          <span aria-hidden="true">{n}s</span>
                        </label>
                      ))}
                    </fieldset>
                  )}
                </div>
              );
            })}
          </div>
          <p className="game-note">{how}</p>
        </PackPicker>
      )}
      {phase === 'ready' && (
        <div className="game-card">
          {last && (
            <div className="turns-last">
              <p className="game-question">
                {last.got ? 'Yes! It was' : each ? 'Time! It was' : 'It was'} “{nameIn(last.prompt, last.performer)}”
              </p>
              {canOops && last.got && oopsButton}
            </div>
          )}
          {/* The time ran out on another since. */}
          {canOops && !last.got && (
            <div className="turns-last">
              <p>Yes! It was “{oopsName}”</p>
              {oopsButton}
            </div>
          )}
          {each && last && (
            <p>
              That’s {scores[last.performer] ?? 0} from {mine ? `${theirName}’s` : 'your'} {span(length)}.{' '}
              {mine ? 'Now it’s your turn.' : `Now it’s ${theirName}’s turn.`}
            </p>
          )}
          {!mine ? (
            <p role="status">
              Waiting for {theirName} to start…
              {each && ` Guess as many as you can in ${length === 60 ? 'a minute' : span(length)}.`}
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
                {each &&
                  ` Keep going until your ${span(length)} ${length === 60 ? 'is' : 'are'} up, while ${theirName} guesses.`}
              </p>
              <button type="button" className="button primary big" onClick={() => say('start')}>
                {each ? `Start my ${span(length)}` : 'Start'}
              </button>
            </>
          )}
        </div>
      )}
      {phase === 'play' && (
        <>
          <div className="turns-last turns-clue" data-room={state.clock !== 'prompt' || undefined}>
            <p className="game-note" role="status">
              {clueLine(pack ?? '', hint, mine ? theirName : null)}
              {/* Where the next one comes at once, this is the only place to see what they gave up on. */}
              {canOops ? (
                <>
                  {' '}
                  · {last.got ? 'Last one' : 'Guessed'}: “{oopsName}”
                </>
              ) : (
                state.clock !== 'prompt' &&
                !hint &&
                last &&
                !last.got &&
                last.performer !== me && <> · Last one: “{nameIn(last.prompt, last.performer)}”</>
              )}
            </p>
            {canOops && oopsButton}
          </div>
          {stage(state, mine, stopped)}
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
          {each && <p>{scoreLine(scores, me, theirName, length)}</p>}
          {canOops && (
            <div className="turns-last">
              <p className="game-question">Yes! It was “{oopsName}”</p>
              {oopsButton}
            </div>
          )}
          <ol className="turns-history" data-pictures={!!memento || undefined}>
            {history.map(
              ({ prompt: was, performer: by, got }, i) =>
                was && (
                  <li key={i}>
                    {memento?.(state, i)}
                    <strong>{nameIn(was, by)}</strong>
                    <span className="game-note">
                      {by === me ? 'You' : theirName} {got !== undefined && ` · ${outcome(got)}`}
                    </span>
                  </li>
                ),
            )}
          </ol>
          <div className="actions">
            {encore && (
              <button type="button" className="button" disabled={stopped} onClick={() => play({ type: 'encore' })}>
                Two more
              </button>
            )}
            {!over && (
              <button
                type="button"
                className="button primary"
                disabled={stopped}
                onClick={() => (atStake ? setRestarting(turn) : play({ type: 'again' }))}
              >
                Play again
              </button>
            )}
          </div>
        </div>
      )}
    </GameFrame>
  );
}
