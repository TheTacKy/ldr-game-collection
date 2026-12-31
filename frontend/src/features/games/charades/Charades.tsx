import { PersonTile } from '../../room/PersonTile';
import type { GameProps } from '../screens';
import { TurnsGame } from '../turns/TurnsGame';

/** Whoever is acting is shown large. */
export function Charades(props: GameProps) {
  const { shared, camera } = props;
  return (
    <TurnsGame
      {...props}
      name="Charades"
      verb={{ you: 'act', they: 'acts' }}
      how="One acts without speaking, and the other guesses out loud."
      ways={[
        { id: 'casual', name: 'Casual', about: 'Eight, with a minute and a half for each' },
        { id: 'speed', name: 'Speed', about: 'As many as you can in three minutes' },
      ]}
      stage={(_, mine) => (
        <div className="charades-stage">
          <PersonTile shared={shared} camera={camera} who={mine ? 'me' : 'other'} />
        </div>
      )}
    />
  );
}
