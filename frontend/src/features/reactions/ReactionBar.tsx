import type { SharedRoom } from '../room/useRoom';
import { REACTIONS, REACTIONS_ON } from './reactions';
import './reactions.css';

/** Six buttons that float something over your own picture, on both screens. */
export function ReactionBar({ shared }: { shared: SharedRoom }) {
  if (!REACTIONS_ON) return null;
  return (
    <div className="reaction-bar" role="group" aria-label="Reactions">
      {REACTIONS.map(({ kind, label, symbol }) => (
        <button
          key={kind}
          type="button"
          className="reaction-button"
          // A mouse never takes the keyboard from a game, so the space bar still works in Charades.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => shared.react(kind)}
        >
          <span aria-hidden="true">{symbol}</span>
          {label}
        </button>
      ))}
    </div>
  );
}
