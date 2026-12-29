import { useState, type FormEvent } from 'react';
import { GameFrame } from '../frame/GameFrame';
import { playersOf } from '../frame/players';
import { useGame } from '../frame/useGame';
import type { GameProps } from '../screens';

const LONGEST_ANSWER = 80;
const ABOUT_EACH = 4;
interface State {
  phase: 'answer' | 'reveal' | 'over';
  index: number;
  total: number;
  kind: 'guess' | 'likely' | null;
  text: string;
  /** Who the question is about. */
  subject: string | null;
  mine: string | null;
  answers: Record<string, string> | null;
  /** Whether the guess was right, once the person it's about has said. */
  right: boolean | null;
  score: Record<string, number>;
}

function AnswerForm({ label, onAnswer }: { label: string; onAnswer: (answer: string) => void }) {
  const [answer, setAnswer] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (answer.trim()) onAnswer(answer.trim());
  };
  return (
    <form className="quiz-form" onSubmit={submit}>
      <div className="field">
        <label htmlFor="quiz-answer">{label}</label>
        <input
          id="quiz-answer"
          autoFocus
          autoComplete="off"
          maxLength={LONGEST_ANSWER}
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
        />
      </div>
      <button type="submit" className="button primary" disabled={!answer.trim()}>
        Lock it in
      </button>
    </form>
  );
}

export function Quiz({ shared, camera, onLeave }: GameProps) {
  const state = useGame<State>(shared);
  const { me, news } = shared;
  const people = news?.people ?? [];
  const { other, who, theirName } = playersOf(people, me);
  const frame = { shared, camera, onLeave, title: 'How well do you know me' };
  if (!state) return <GameFrame {...frame} status="" busy={false} children={null} />;

  const { phase, index, total, kind, text, subject, mine, answers, right, score } = state;
  const play = (type: string, more = {}) => shared.play({ type, index, ...more });
  const aboutMe = subject === me;
  const status =
    phase === 'over'
      ? 'That’s all ten'
      : kind === 'likely'
        ? 'Who’s more likely to…'
        : aboutMe
          ? 'This one’s about you'
          : `This one’s about ${theirName}`;
  const settled = kind === 'likely' || right !== null;
  const same = answers && other && answers[me] === answers[other.id];
  return (
    <GameFrame
      {...frame}
      status={status}
      busy={phase !== 'over' && (index > 0 || !!mine)}
      aside={
        phase !== 'over' && (
          <p className="game-note">
            Question {index + 1} of {total}
          </p>
        )
      }
    >
      <div className="game-card">
        {phase === 'over' ? (
          <>
            <p className="game-question">
              You guessed {score[me] ?? 0} of {ABOUT_EACH} about {theirName}, and {theirName} guessed{' '}
              {score[other?.id ?? ''] ?? 0} of {ABOUT_EACH} about you.
            </p>
            <button type="button" className="button primary big" onClick={() => play('again')}>
              Play again
            </button>
          </>
        ) : (
          <p className="game-question">{kind === 'likely' ? `…${text}?` : text}</p>
        )}
        {phase === 'answer' && mine !== null && (
          <p role="status">
            {kind === 'likely' ? `You picked ${mine === me ? 'yourself' : theirName}` : `You said “${mine}”`}. Waiting
            for {theirName}…
          </p>
        )}
        {phase === 'answer' && mine === null && kind === 'guess' && (
          <AnswerForm
            key={index}
            label={aboutMe ? 'Your real answer' : `What will ${theirName} say?`}
            onAnswer={(answer) => play('answer', { answer })}
          />
        )}
        {phase === 'answer' && mine === null && kind === 'likely' && (
          <div className="actions">
            {people.map((p) => (
              <button key={p.id} type="button" className="button big" onClick={() => play('answer', { answer: p.id })}>
                {p.id === me ? 'Me' : p.name}
              </button>
            ))}
          </div>
        )}
        {answers && kind === 'guess' && (
          <dl className="quiz-answers">
            {[subject!, ...Object.keys(answers).filter((id) => id !== subject)].map((id) => (
              <div key={id}>
                <dt>
                  {who(id)} {id === subject ? 'said' : 'guessed'}
                </dt>
                <dd>{answers[id]}</dd>
              </div>
            ))}
          </dl>
        )}
        {answers && kind === 'likely' && (
          <p className="quiz-result" role="status">
            {same
              ? `You both picked ${answers[me] === me ? 'you' : theirName}`
              : answers[me] === me
                ? 'You each picked yourselves'
                : 'You each picked the other'}
          </p>
        )}
        {answers && !settled && aboutMe && (
          <div className="quiz-mark">
            <p>Did {theirName} get it?</p>
            <div className="actions">
              <button type="button" className="button primary" onClick={() => play('mark', { right: true })}>
                Yes, that counts
              </button>
              <button type="button" className="button" onClick={() => play('mark', { right: false })}>
                Not this time
              </button>
            </div>
          </div>
        )}
        {answers && !settled && !aboutMe && <p role="status">{theirName} is deciding whether that counts…</p>}
        {answers && settled && (
          <>
            {kind === 'guess' && (
              <p className="quiz-result" role="status">
                {right ? 'That counts!' : 'Not this time'}
              </p>
            )}
            <button type="button" className="button primary" onClick={() => play('next')}>
              {index + 1 === total ? 'See how you did' : 'Next question'}
            </button>
          </>
        )}
      </div>
    </GameFrame>
  );
}
