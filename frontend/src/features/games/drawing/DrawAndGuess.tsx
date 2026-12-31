import type { GameProps } from '../screens';
import { TurnsGame } from '../turns/TurnsGame';
import { Easel, type DrawingState } from './Easel';
import { Picture } from './Picture';

export function DrawAndGuess(props: GameProps) {
  return (
    <TurnsGame<DrawingState>
      {...props}
      name="Draw and guess"
      verb={{ you: 'draw', they: 'draws' }}
      how="One draws, without letters or numbers, and the other guesses out loud."
      ways={[
        { id: 'casual', name: 'Casual', about: 'Eight, with a minute and a half for each' },
        { id: 'speed', name: 'Speed', about: 'As many as you can in three minutes' },
      ]}
      stage={(state, mine, paused) => <Easel shared={props.shared} {...{ state, mine, paused }} />}
      memento={({ drawings, history }, i) => (
        <Picture strokes={drawings?.[i] ?? []} label={`Drawing of ${history[i]!.prompt}`} />
      )}
    />
  );
}
