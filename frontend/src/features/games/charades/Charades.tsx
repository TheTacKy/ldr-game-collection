import { PersonTile } from '../../room/PersonTile';
import { playersOf } from '../frame/players';
import { useGame } from '../frame/useGame';
import type { GameProps } from '../screens';
import { TurnsGame } from '../turns/TurnsGame';
import { ReplayChoice, ReplayClip } from './ReplayViews';
import { useReplays, type CharadesState } from './useReplays';

/** Whoever is acting is shown large, and so is their prompt, because they're standing. */
export function Charades(props: GameProps) {
  const { shared, camera, onLeave } = props;
  const state = useGame<CharadesState>(shared);
  const replays = useReplays(shared, camera, state);
  const { clips, atStake } = replays;
  const { theirName, paused } = playersOf(shared.news?.people ?? [], shared.me);
  // The clips go straight away, even if the server can't be told yet.
  const leave = () => {
    replays.clear();
    onLeave();
  };
  return (
    <TurnsGame
      {...props}
      onLeave={leave}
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
      silent
      underCameras={
        state && (
          <ReplayChoice
            {...{ replays, theirName }}
            paused={paused || shared.lost}
            lost={shared.lost}
            over={state.phase === 'over'}
            playing={state.phase === 'play'}
          />
        )
      }
      atStake={atStake ? 'Replays you haven’t downloaded will be deleted for both of you.' : undefined}
      memento={(_, index) => {
        const clip = clips.find((c) => c.index === index);
        return clip && <ReplayClip clip={clip} />;
      }}
      stage={(_, mine) => (
        <div className="charades-stage" data-mine={mine || undefined}>
          <PersonTile shared={shared} camera={camera} who={mine ? 'me' : 'other'} />
        </div>
      )}
    />
  );
}
