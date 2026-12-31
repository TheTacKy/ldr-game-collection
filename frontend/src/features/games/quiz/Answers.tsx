import type { QuizState, Say } from './state';

interface Props {
  state: QuizState;
  say: Say;
  me: string;
  theirName: string;
}

/** Once both have answered: the person it's about looks at the guess, and then shows both. */
export function Answers({ state, say, me, theirName }: Props) {
  const { phase, subject, answers, mine, exact, right, more, index, total } = state;
  const aboutMe = subject === me;
  if (phase === 'mark' && !aboutMe)
    return (
      <>
        <p className="quiz-mine">
          You guessed <bdi>{mine}</bdi>
        </p>
        <p role="status">{theirName} is looking at your guess, and will show you the answer…</p>
      </>
    );
  if (!answers) return null;
  const theirs = Object.keys(answers).find((id) => id !== me) ?? '';
  const both = [
    { who: aboutMe ? 'Your answer' : `${theirName}’s answer`, text: answers[aboutMe ? me : theirs]! },
    { who: aboutMe ? `${theirName}’s guess` : 'Your guess', text: answers[aboutMe ? theirs : me]! },
  ];
  // The guess comes first for the person it's about: that's what they are here to look at.
  if (phase === 'mark') both.reverse();
  return (
    <>
      {subject === null ? (
        <p className="quiz-result" role="status">
          {answers[me] === answers[theirs]
            ? `You both picked ${answers[me] === me ? 'you' : theirName}`
            : answers[me] === me
              ? 'You each picked yourselves'
              : 'You each picked the other'}
        </p>
      ) : (
        <dl className="quiz-answers">
          {both.map(({ who, text }) => (
            <div key={who}>
              <dt>{who}</dt>
              <dd dir="auto" data-long={text.length > 30 || undefined}>
                {text}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {phase === 'mark' && (
        <>
          <p role="status">
            {exact === true
              ? `Spot on! ${theirName} can’t see your answer yet.`
              : exact === false
                ? `Not this time. ${theirName} can’t see your answer yet.`
                : `Does that count? ${theirName} sees your answer when you choose.`}
          </p>
          <div className="actions">
            {exact === null ? (
              <>
                <button type="button" className="button primary" onClick={() => say('mark', { right: true })}>
                  Yes, that counts
                </button>
                <button type="button" className="button" onClick={() => say('mark', { right: false })}>
                  Not this time
                </button>
              </>
            ) : (
              <button type="button" className="button primary" onClick={() => say('mark', { right: exact })}>
                Show my answer
              </button>
            )}
          </div>
        </>
      )}
      {phase === 'reveal' && (
        <>
          {right !== null && (
            <p className="quiz-result" role="status">
              {right
                ? `${aboutMe ? theirName : 'You'} knew that!`
                : `Now ${aboutMe ? `${theirName} knows` : 'you know'}`}
            </p>
          )}
          <p>
            <strong>Tell me more:</strong> {more}
          </p>
          <button type="button" className="button primary" onClick={() => say('next')}>
            {index + 1 === total ? 'See what you learned' : 'Next question'}
          </button>
        </>
      )}
    </>
  );
}
