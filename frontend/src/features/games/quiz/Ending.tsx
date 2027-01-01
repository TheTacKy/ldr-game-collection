import type { Done, QuizState, Say } from './state';

interface Props {
  state: QuizState;
  say: Say;
  me: string;
  theirName: string;
}

/** What they knew, and what they didn't until tonight. Nobody wins. */
export function Ending({ state: { history, score, both }, say, me, theirName }: Props) {
  const about = (id: string) => (id === me ? 'About you' : `About ${theirName}`);
  /** All the points there were to get, about the other or about me. */
  const outOf = (aboutThem: boolean) =>
    history.filter((h) => (h.subject !== me) === aboutThem).reduce((sum, h) => sum + h.worth, 0);
  const points = (n: number) => `${n} ${n === 1 ? 'point' : 'points'}`;
  const theirScore = Object.entries(score).find(([id]) => id !== me)?.[1] ?? 0;
  /** Each list scrolls on its own, if it has to, so it can be reached by keyboard. */
  const list = (title: string, empty: string, items: Done[]) => (
    <section aria-label={title}>
      <h2>{title}</h2>
      {items.length === 0 && <p className="game-note">{empty}</p>}
      <ul tabIndex={items.length ? 0 : undefined} aria-label={title}>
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
            `You got ${score[me] ?? 0} of ${points(outOf(true))} about ${theirName}. ${theirName} got ${theirScore} of ${points(outOf(false))} about you.`}
        </p>
        <div className="actions">
          <button type="button" className="button" onClick={() => say('change')}>
            Change packs or length
          </button>
          <button type="button" className="button primary" onClick={() => say('again')}>
            Play again
          </button>
        </div>
      </div>
      {history.length === 0 && both.length === 0 ? (
        <p>You skipped the lot, and that’s fine. Try some other packs?</p>
      ) : (
        <div className="quiz-lists">
          {history.length > 0 && (
            <>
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
            </>
          )}
          {both.length > 0 && (
            <section aria-label="Who’s more likely">
              <h2>Who’s more likely</h2>
              <ul tabIndex={0} aria-label="Who’s more likely">
                {both.map(({ text, picks }) => (
                  <li key={text}>
                    <span className="game-note">…{text}?</span>
                    <strong>
                      You picked {picks[me] === me ? 'yourself' : theirName}. {theirName} picked{' '}
                      {Object.entries(picks).some(([id, pick]) => id !== me && pick === me) ? 'you' : 'themselves'}.
                    </strong>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
