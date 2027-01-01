import { useState } from 'react';
import { LeaveToast } from '../../../shared/ui/LeaveToast';
import { GameFrame } from '../frame/GameFrame';
import { playersOf } from '../frame/players';
import { useGame } from '../frame/useGame';
import { useCardsSounds } from '../gameSounds';
import { PackPicker, type ChoiceState } from '../packs/PackPicker';
import type { GameProps } from '../screens';
import { CardTable } from './CardTable';
import { Heart } from './Heart';
import { NoteForm } from './NoteForm';
import { loadSaved, removeCard, saveCard } from './saved';
import { SavedCards } from './SavedCards';
import { Sides } from './Sides';
import { useLastNote } from './useLastNote';
import './cards.css';

export interface Card {
  text: string;
  pack: string;
  /** Only on a “this or that” card. */
  sides: [string, string] | null;
  /** Something to do together, instead of a question. */
  wild: boolean;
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
  /** The last skip can still be taken back. */
  canUnskip: boolean;
  /** Whether each can still ask the other to dig deeper. */
  digs: { mine: boolean; theirs: boolean };
  /** Who asked for more on this card. */
  dug: string | null;
  noteSent: boolean;
  theirNote: boolean;
  /** They have started one, and not left it yet. */
  theirWriting: boolean;
}
const MOST_KEPT = 10;

/** One picks a card and answers first, then the other, and they swap for the next one. */
export function QuestionCards({ shared, camera, onLeave, onUnsaved }: GameProps) {
  const state = useGame<CardsState>(shared);
  useCardsSounds(state);
  const { me, play, news } = shared;
  const [hearts, setHearts] = useState(loadSaved);
  const [listing, setListing] = useState(false);
  const { theirName } = playersOf(news?.people ?? [], me);
  const note = useLastNote(state, shared, theirName, onLeave, onUnsaved);
  const frame = { shared, camera, onLeave: note.leave, title: 'Question cards' };
  if (!state) return <GameFrame {...frame} status="" busy={false} children={null} />;

  const { phase, choice, picker, turn, now, theirs, saved, digs, dug } = state;
  const mine = picker === me,
    revealed = theirs !== null;
  const say = (type: string, pick?: number) => play({ type, turn, pick });
  const status = {
    choose: 'What do you feel like talking about?',
    pick: mine ? 'Your pick' : `${theirName}’s pick`,
    answer: dug
      ? dug === me
        ? `You want ${theirName} to dig deeper`
        : `${theirName} wants you to dig deeper. Say a bit more.`
      : now?.wild
        ? 'Do this one together'
        : now?.sides
          ? revealed
            ? `Tell each other why, ${mine ? 'you' : theirName} first`
            : 'Both tap a side'
          : mine
            ? `You answer first, then ${theirName}`
            : `${theirName} answers first, then you`,
    last: 'One last card, for both of you',
    over: 'That was lovely',
  }[phase];

  const hearted = !!now && hearts.some(({ text }) => text === now.text);
  const savedButton = (
    <button type="button" className="button" onClick={() => setListing(true)}>
      Saved cards{hearts.length > 0 && ` (${hearts.length})`}
    </button>
  );

  return (
    <>
      <GameFrame
        {...frame}
        status={status}
        busy={!note.question && phase !== 'over' && (phase !== 'choose' || turn > 1)}
      >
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
              {savedButton}
            </div>
          </PackPicker>
        )}
        {phase === 'pick' && <CardTable key={turn} state={state} mine={mine} theirName={theirName} say={say} />}
        {(phase === 'answer' || phase === 'last') && now && (
          <div className="game-card card-open" key={turn}>
            <p className="game-note">
              {now.pack}
              {phase === 'answer' && ` · ${mine ? 'Your' : `${theirName}’s`} pick`}
            </p>
            <Heart on={hearted} onToggle={() => setHearts(hearted ? removeCard(now.text) : saveCard(now))} />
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
                      {!mine && !now.sides && !now.wild && digs.mine && (
                        <button type="button" className="button big" onClick={() => say('dig')}>
                          Dig deeper
                        </button>
                      )}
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
          <div className="game-card cards-over">
            <p className="game-question">Thank you for talking with each other. Same table next time?</p>
            <NoteForm
              sent={state.noteSent}
              theirs={state.theirNote}
              theirName={theirName}
              theyWrite={state.theirWriting}
              draft={note.draft}
              onDraft={note.setDraft}
              onSend={() => play({ type: 'note', text: note.draft })}
            />
            {saved > 0 && (
              <p>
                You still have {saved === 1 ? 'a card' : `${saved} cards`} kept for later, until you go back to the
                space.
              </p>
            )}
            <div className="actions">
              <button type="button" className="button primary big" onClick={note.leave}>
                Back to the space
              </button>
              <button type="button" className="button big" onClick={() => say('resume')}>
                Keep going
              </button>
              {savedButton}
            </div>
          </div>
        )}
      </GameFrame>
      {note.asking && note.question && (
        <LeaveToast {...note.question} action="Go back anyway" onStay={note.stay} onLeave={onLeave} />
      )}
      {listing && (
        <SavedCards cards={hearts} onRemove={(text) => setHearts(removeCard(text))} onClose={() => setListing(false)} />
      )}
    </>
  );
}
