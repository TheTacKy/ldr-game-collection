import type { CSSProperties } from 'react';

interface Props {
  shots: string[];
  total: number;
  /** The one photo being taken again, if it isn't a whole set. */
  only: number | null;
  onStop?: () => void;
}

/** The photos so far, and how many are left. */
export function Film({ shots, total, only, onStop }: Props) {
  return (
    <footer className="film" style={{ '--photos': total } as CSSProperties}>
      <div className="film-status">
        <p>{only === null ? `Photo ${Math.min(shots.length + 1, total)} of ${total}` : `Photo ${only + 1} again`}</p>
        {onStop && (
          <button type="button" className="button small" onClick={onStop}>
            Stop
          </button>
        )}
      </div>
      <ol>
        {Array.from({ length: total }, (_, i) => (
          <li key={i} className={i === shots.length ? 'is-next' : ''}>
            {shots[i] ? <img src={shots[i]} alt={`Photo ${(only ?? i) + 1}, taken`} /> : (only ?? i) + 1}
          </li>
        ))}
      </ol>
    </footer>
  );
}
