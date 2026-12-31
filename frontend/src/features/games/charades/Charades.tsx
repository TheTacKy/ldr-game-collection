import { PersonTile } from '../../room/PersonTile';
import type { GameProps } from '../screens';
import { TurnsGame } from '../turns/TurnsGame';

/** Whoever is acting is shown large, and so is their prompt, because they're standing. */
export function Charades(props: GameProps) {
  const { shared, camera } = props;
  return (
    <TurnsGame
      {...props}
      name="Charades"
      verb={{ you: 'act', they: 'acts' }}
      how="One acts without speaking, and the other guesses out loud."
      ways={[
        { id: 'casual', name: 'Casual', about: (s) => `Eight, ${s} seconds for each`, seconds: 90 },
        { id: 'speed', name: 'Speed', about: 'Take turns for 3 minutes' },
        {
          id: 'each',
          name: (s) => (s === 60 ? 'A minute each' : `${s} seconds each`),
          about: 'One acts nonstop, then swap',
          seconds: 60,
        },
      ]}
      spaceBar
      stage={(_, mine) => (
        <div className="charades-stage" data-mine={mine || undefined}>
          <PersonTile shared={shared} camera={camera} who={mine ? 'me' : 'other'} />
        </div>
      )}
    />
  );
}
