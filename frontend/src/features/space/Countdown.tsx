import './countdown.css';

interface Props {
  /** The game that is about to start, if one is. */
  game: string | undefined;
  seconds: number;
}

/** The 3, 2, 1 over the whole window. Clicks and keys go through it, so either person can still walk away. */
export function Countdown({ game, seconds }: Props) {
  return (
    <>
      {/* Always here, or a screen reader may miss the first number. */}
      <p className="sr-only" role="status">
        {game && `${game} starts in ${seconds}${seconds >= 3 ? '. Walk away to stop it.' : ''}`}
      </p>
      {game && (
        <div className="countdown" aria-hidden="true">
          <span className="countdown-game">{game}</span>
          {/* A new element for each number, so that each one pops in. */}
          <span key={seconds} className="countdown-number">
            {seconds}
          </span>
          <span className="countdown-stop">Walk away to stop it</span>
        </div>
      )}
    </>
  );
}
