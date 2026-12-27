import type { CSSProperties } from 'react';

/** The photos so far, and how many are left. */
export function Film({ shots, total, onStop }: { shots: string[]; total: number; onStop?: () => void }) {
  return (
    <footer className="film" style={{ '--photos': total } as CSSProperties}>
      <div className="film-status">
        <p>
          Photo {Math.min(shots.length + 1, total)} of {total}
        </p>
        {onStop && (
          <button type="button" className="button small" onClick={onStop}>
            Stop
          </button>
        )}
      </div>
      <ol>
        {Array.from({ length: total }, (_, i) => (
          <li key={i} className={i === shots.length ? 'is-next' : ''}>
            {shots[i] ? <img src={shots[i]} alt={`Photo ${i + 1}, taken`} /> : i + 1}
          </li>
        ))}
      </ol>
    </footer>
  );
}
