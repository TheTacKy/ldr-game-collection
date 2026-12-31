import { useRef, useState, type FormEvent } from 'react';
import type { SharedRoom } from '../../room/useRoom';
import type { QuizState, Say } from './state';
import { useTyping } from './useTyping';

/** The same limit as on the server. */
const LONGEST = 100;
/** The other person is told that somebody is typing at most this often. */
const TELL_EVERY = 2000;
interface Props {
  state: QuizState;
  say: Say;
  me: string;
  other: { id: string; name: string } | undefined;
  listen: SharedRoom['listen'];
}

/** Where somebody answers, or guesses. Taps can be changed by tapping another, and the rest with a button. */
export function Answering({ state, say, me, other, listen }: Props) {
  const { kind, choices, mine, answered, subject, skipped, turn } = state;
  const theyHaveAnswered = !!other && answered.includes(other.id);
  const typing = useTyping(listen, turn, theyHaveAnswered);
  const told = useRef(0);
  const tellTyping = () => {
    if (Date.now() - told.current < TELL_EVERY) return;
    told.current = Date.now();
    say('typing');
  };
  const [changing, setChanging] = useState(false);
  const theirName = other?.name ?? 'The other person';
  const answer = (value: string | number) => {
    say('answer', { answer: value });
    setChanging(false);
  };
  const taps =
    kind === 'pick'
      ? choices.map((c) => ({ value: c, label: c }))
      : kind === 'likely'
        ? [
            { value: me, label: 'Me' },
            { value: other?.id ?? '', label: theirName },
          ]
        : [];
  const label = subject === me ? 'Your real answer' : `What will ${theirName} say?`;
  const Form = kind === 'number' ? NumberForm : WriteForm;
  return (
    <>
      {taps.length > 0 && (
        <div className="quiz-taps" role="group" aria-label={subject ? label : 'Who?'}>
          {taps.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              className="button big"
              aria-pressed={mine === value}
              onClick={() => answer(value)}
            >
              <bdi>{label}</bdi>
            </button>
          ))}
        </div>
      )}
      {!taps.length && (mine === null || changing) && (
        <Form label={label} state={state} onAnswer={answer} onType={tellTyping} />
      )}
      {!taps.length && mine !== null && !changing && (
        <p className="quiz-mine">
          {subject === me ? 'You said' : 'You guessed'} <bdi>{mine}</bdi>
          <button type="button" className="button small" onClick={() => setChanging(true)}>
            Change it
          </button>
        </p>
      )}
      <div className="quiz-foot">
        <p className="game-note" role="status">
          {typing ? (
            <>
              <span className="quiz-dots" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
              {theirName} is typing…
            </>
          ) : mine !== null ? (
            `Waiting for ${theirName}…`
          ) : theyHaveAnswered ? (
            `${theirName} has answered`
          ) : skipped ? (
            'Skipped. How about this one?'
          ) : subject === null ? (
            'You’ll see each other’s pick once you’ve both chosen'
          ) : subject === me ? (
            `${theirName} is guessing what you’ll say`
          ) : (
            `${theirName} is answering this for real`
          )}
        </p>
        <button type="button" className="button small" onClick={() => say('skip')}>
          Skip this one
        </button>
      </div>
    </>
  );
}

interface FormProps {
  label: string;
  state: QuizState;
  onAnswer: (answer: string | number) => void;
  /** Only for typed answers. */
  onType: () => void;
}
function WriteForm({ label, state, onAnswer, onType }: FormProps) {
  const [text, setText] = useState(state.mine ?? '');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim()) onAnswer(text.trim());
  };
  return (
    <form className="quiz-form" onSubmit={submit}>
      <div className="field">
        <label htmlFor="quiz-answer">{label}</label>
        <input
          id="quiz-answer"
          autoFocus
          autoComplete="off"
          dir="auto"
          maxLength={LONGEST}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            onType();
          }}
        />
      </div>
      <button type="submit" className="button primary" disabled={!text.trim()}>
        Lock it in
      </button>
    </form>
  );
}
function NumberForm({ label, state: { min, max, mine }, onAnswer }: FormProps) {
  const [number, setNumber] = useState(mine === null ? Math.round((min + max) / 2) : Number(mine));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onAnswer(number);
  };
  return (
    <form className="quiz-form" onSubmit={submit}>
      <div className="quiz-number">
        <label htmlFor="quiz-answer">{label}</label>
        <output htmlFor="quiz-answer">{number}</output>
        <input
          id="quiz-answer"
          type="range"
          min={min}
          max={max}
          value={number}
          onChange={(e) => setNumber(Number(e.target.value))}
        />
        <span className="game-note" aria-hidden="true">
          <span>{min}</span>
          <span>{max}</span>
        </span>
      </div>
      <button type="submit" className="button primary">
        Lock it in
      </button>
    </form>
  );
}
