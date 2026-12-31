import { GameFrame } from '../frame/GameFrame';
import { playersOf } from '../frame/players';
import { useGame } from '../frame/useGame';
import { PackPicker, type ChoiceState } from '../packs/PackPicker';
import type { GameProps } from '../screens';
import { CardTable } from './CardTable';
import { Sides } from './Sides';
import './cards.css';

export interface Card {
  text: string;
  pack: string;
  /** Only on a “this or that” card. */
  sides: [string, string] | null;
}
export interface CardsState {
  phase: 'choose' | 'pick' | 'answer' | 'last' | 'over';
  choice: ChoiceState;
  /** Whose pick it is. They answer first, too. */
  picker: string;
  turn: number;
  cards: Card[];
  now: Card | null;
  mine: number | null;
  /** Null until both have chosen a side. */
  theirs: number | null;
  /** The other person has chosen a side, and this person hasn't. */
  waiting: boolean;
  kept: Card[];
  saved: number;
}
const MOST_KEPT = 10;

/** One picks a card and answers first, then the other, and they swap for the next one. */
export function QuestionCards({ shared, camera, onLeave }: GameProps) {
  const state = useGame<CardsState>(shared);
  const { me, play, news } = shared;
  const { theirName } = playersOf(news?.people ?? [], me);
  const frame = { shared, camera, onLeave, title: 'Question cards' };
  if (!state) return <GameFrame {...frame} status="" busy={false} children={null} />;

  const { phase, choice, picker, turn, now, theirs, saved } = state;
  const mine = picker === me,
    revealed = theirs !== null;
  const say = (type: string, pick?: number) => play({ type, turn, pick });
  const status = {
    choose: 'What do you feel like talking about?',
    pick: mine ? 'Your pick' : `${theirName}’s pick`,
    answer: now?.sides
      ? revealed
        ? `Tell each other why, ${mine ? 'you' : theirName} first`
        : 'Both tap a side'
      : mine
        ? `You answer first, then ${theirName}`
        : `${theirName} answers first, then you`,
    last: 'One last card, for both of you',
    over: 'That was lovely',
  }[phase];

  return (
    <GameFrame {...frame} status={status} busy={phase !== 'over' && (phase !== 'choose' || turn > 1)}>
      {phase === 'choose' && (
        <PackPicker choice={choice} play={play}>
          <div className="cards-start">
            <button
              type="button"
              className="button primary big"
              onClick={() => play({ type: 'begin', picked: choice.picked })}
            >
              {turn > 1 ? 'Keep playing' : 'Start'}
            </button>
            <p className="game-note">
              {turn > 1
                ? 'Any cards you kept for later stay with you.'
                : 'Take turns to pick a card. Whoever picks it answers first, out loud.'}
            </p>
          </div>
        </PackPicker>
      )}
      {phase === 'pick' && <CardTable key={turn} state={state} mine={mine} theirName={theirName} say={say} />}
      {(phase === 'answer' || phase === 'last') && now && (
        <div className="game-card" key={turn}>
          <p className="game-note">
            {now.pack}
            {phase === 'answer' && ` · ${mine ? 'Your' : `${theirName}’s`} pick`}
          </p>
          {now.sides ? (
            <Sides state={state} sides={now.sides} theirName={theirName} say={say} />
          ) : (
            <p className="game-question" aria-live="polite">
              {now.text}
            </p>
          )}
          {phase === 'last' ? (
            <>
              <div className="actions">
                <button type="button" className="button primary big" onClick={() => say('finish')}>
                  That’s us for now
                </button>
                <button type="button" className="button big" onClick={() => say('resume')}>
                  Keep going
                </button>
              </div>
              <p className="game-note">Take your time. Both of you answer this one.</p>
            </>
          ) : (
            <>
              <div className="actions">
                {(!now.sides || revealed) && (
                  <button type="button" className="button primary big" onClick={() => say('next')}>
                    Next card
                  </button>
                )}
                {!revealed && (
                  <>
                    <button
                      type="button"
                      className="button big"
                      disabled={saved >= MOST_KEPT}
                      onClick={() => say('keep')}
                    >
                      {saved >= MOST_KEPT ? `${MOST_KEPT} kept already` : 'Keep for later'}
                    </button>
                    <button type="button" className="button big" onClick={() => say('skip')}>
                      Skip
                    </button>
                  </>
                )}
              </div>
              <p className="game-note">
                {mine ? `${theirName} picks the next one.` : 'You pick the next one.'}
                {!revealed && ` If you keep or skip this, ${mine ? 'you pick' : `${theirName} picks`} again.`}
              </p>
            </>
          )}
        </div>
      )}
      {phase === 'over' && (
        <div className="game-card">
          <p className="game-question">Thank you for talking with each other. Same table next time?</p>
          {saved > 0 && (
            <p>
              You still have {saved === 1 ? 'a card' : `${saved} cards`} kept for later, until you go back to the space.
            </p>
          )}
          <div className="actions">
            <button type="button" className="button primary big" onClick={onLeave}>
              Back to the space
            </button>
            <button type="button" className="button big" onClick={() => say('resume')}>
              Keep going
            </button>
          </div>
        </div>
      )}
    </GameFrame>
  );
}
