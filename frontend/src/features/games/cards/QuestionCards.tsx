import { GameFrame } from '../frame/GameFrame';
import { useGame } from '../frame/useGame';
import type { GameProps } from '../screens';

interface State {
  prompt: string;
  number: number;
}

/** Both see the same question, and talk. */
export function QuestionCards({ shared, camera, onLeave }: GameProps) {
  const state = useGame<State>(shared);
  return (
    <GameFrame {...{ shared, camera, onLeave }} title="Question cards" status="Take turns to answer" busy={false}>
      {state && (
        <div className="game-card">
          <p className="game-question" aria-live="polite">
            {state.prompt}
          </p>
          <button
            type="button"
            className="button primary big"
            onClick={() => shared.play({ type: 'next', number: state.number })}
          >
            Next card
          </button>
          <p className="game-note">Skip any you like. Either of you can draw the next one.</p>
        </div>
      )}
    </GameFrame>
  );
}
