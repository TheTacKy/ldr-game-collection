import { useEffect } from 'react';
import { PersonTile } from '../../room/PersonTile';
import { playersOf } from '../frame/players';
import { useGame } from '../frame/useGame';
import type { GameProps } from '../screens';
import { CharadesPicture } from '../start/pictures/CharadesPicture';
import { TurnsGame } from '../turns/TurnsGame';
import { ReplayChoice, ReplayClip } from './ReplayViews';
import { useReplays, type CharadesState } from './useReplays';

const CLIPS_LOST = 'Clips you haven’t downloaded will be lost.';

/** Whoever is acting is shown large, and so is their prompt, because they're standing. */
export function Charades(props: GameProps) {
  const { shared, camera, over, onUnsaved, onLeave } = props;
  const state = useGame<CharadesState>(shared);
  const replays = useReplays(shared, camera, state, over);
  const { clips, atStake } = replays;
  const { theirName, paused, looks } = playersOf(shared.news?.people ?? [], shared.me);
  const hasClips = clips.length > 0;
  useEffect(() => {
    onUnsaved(hasClips ? CLIPS_LOST : '');
    return () => onUnsaved('');
  }, [hasClips, onUnsaved]);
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
      picture={<CharadesPicture looks={looks} />}
      ways={[
        { id: 'casual', name: 'Casual', about: (s) => `Eight, ${s} seconds for each` },
        { id: 'speed', name: 'Speed', about: 'Take turns for 3 minutes' },
        {
          id: 'each',
          name: (s) => (s === 60 ? 'A minute each' : `${s} seconds each`),
          about: 'One acts nonstop, then swap',
        },
      ]}
      spaceBar
      silent
      underCameras={
        over ? (
          <p className="game-note" role="status">
            The game has ended. Download your clips before you go back.
          </p>
        ) : (
          state && (
            <ReplayChoice
              {...{ replays, theirName }}
              paused={paused || shared.lost}
              lost={shared.lost}
              over={state.phase === 'over'}
              playing={state.phase === 'play'}
            />
          )
        )
      }
      atStake={
        !atStake ? undefined : over ? CLIPS_LOST : 'Replays you haven’t downloaded will be deleted for both of you.'
      }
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
