import type { Done, QuizState, Say } from './state';

interface Props {
  state: QuizState;
  say: Say;
  me: string;
  theirName: string;
}

/** What they knew, and what they didn't until tonight. Nobody wins. */
export function Ending({ state: { history, score }, say, me, theirName }: Props) {
  const about = (id: string) => (id === me ? 'About you' : `About ${theirName}`);
  const ask = (mine: boolean) => history.filter((h) => (h.subject !== me) === mine).length;
  const theirScore = Object.entries(score).find(([id]) => id !== me)?.[1] ?? 0;
  const list = (title: string, empty: string, items: Done[]) => (
    <section aria-label={title}>
      <h2>{title}</h2>
      {items.length === 0 && <p className="game-note">{empty}</p>}
      <ul>
        {items.map(({ text, subject, answer }) => (
          <li key={text}>
            <span className="game-note">
              {about(subject)} · {text}
            </span>
            <strong dir="auto">{answer}</strong>
          </li>
        ))}
      </ul>
    </section>
  );
  return (
    <div className="quiz-ending">
      <div className="quiz-foot">
        <p className="game-note">
          {history.length > 0 &&
            `You knew ${score[me] ?? 0} of ${ask(true)} about ${theirName}. ${theirName} knew ${theirScore} of ${ask(false)} about you.`}
        </p>
        <div className="actions">
          <button type="button" className="button" onClick={() => say('change')}>
            Change
          </button>
          <button type="button" className="button primary" onClick={() => say('again')}>
            Play again
          </button>
        </div>
      </div>
      {history.length > 0 ? (
        <div className="quiz-lists">
          {list(
            'You knew',
            'Nothing yet, which means plenty left to find out.',
            history.filter((h) => h.right),
          )}
          {list(
            'New tonight',
            'Nothing at all. You two really pay attention.',
            history.filter((h) => !h.right),
          )}
        </div>
      ) : (
        <p>You skipped the lot, and that’s fine. Try some other packs?</p>
      )}
    </div>
  );
}
