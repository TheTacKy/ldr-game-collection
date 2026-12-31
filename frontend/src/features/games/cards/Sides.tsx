import type { CardsState } from './QuestionCards';

interface Props {
  state: CardsState;
  sides: [string, string];
  theirName: string;
  say: (type: string, pick?: number) => void;
}

/** “This or that”: each taps a side in secret, and then both show. */
export function Sides({ state: { mine, theirs, waiting }, sides, theirName, say }: Props) {
  const revealed = theirs !== null;
  return (
    <>
      <div className="card-sides">
        {sides.map((side, i) => {
          const who = [mine === i && 'You', theirs === i && theirName].filter(Boolean).join(' and ');
          return (
            <button
              key={side}
              type="button"
              className="card-side"
              aria-pressed={mine === i}
              disabled={revealed}
              onClick={() => say('side', i)}
            >
              <strong>{side}</strong>
              <span>{who && (revealed ? who : 'Your side')}</span>
            </button>
          );
        })}
      </div>
      <p role="status">
        {revealed
          ? mine === theirs
            ? 'You both chose the same.'
            : 'You chose differently.'
          : mine !== null
            ? `Waiting for ${theirName}. You can still change your mind.`
            : waiting
              ? `${theirName} has chosen. Your turn.`
              : 'You’ll see each other’s once you’ve both chosen.'}
      </p>
    </>
  );
}
