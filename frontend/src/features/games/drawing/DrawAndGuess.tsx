import { useCallback } from 'react';
import { useLatest } from '../../../shared/lib/useLatest';
import type { SharedRoom } from '../../room/useRoom';
import type { GameMessage } from '../../room/roomLine';
import { useGame } from '../frame/useGame';
import { useEndSound } from '../gameSounds';
import type { GameProps } from '../screens';
import { DrawingPicture } from '../start/pictures/DrawingPicture';
import { TurnsGame, type TurnsState } from '../turns/TurnsGame';
import { DrawTogether, type TogetherState } from './DrawTogether';
import { Easel } from './Easel';
import { Gallery, type GalleryState } from './Gallery';
import type { Sketch } from './strokes';
import { useTools } from './Tools';

type DrawingState = Omit<TurnsState, 'phase'> & { phase: 'choose' | 'ready' | 'play' } & Sketch;
type State = DrawingState | TogetherState | GalleryState;

/** Shows the turn-taking game, or drawing at the same time, or the end of either. All of them start on its pack screen. */
export function DrawAndGuess(props: GameProps) {
  const state = useGame<State>(props.shared);
  const tools = useTools();
  const shared = useReplay(props.shared, state);
  useEndSound(state);
  if (state?.phase === 'over') return <Gallery {...props} state={state} />;
  if (state && 'pressed' in state) return <DrawTogether {...props} {...{ state, tools }} />;
  return (
    <TurnsGame<TurnsState & Sketch>
      {...props}
      shared={shared}
      name="Draw and guess"
      verb={{ you: 'draw', they: 'draws' }}
      how="No letters or numbers in your drawings, please."
      picture={<DrawingPicture />}
      ways={[
        { id: 'casual', name: 'Take turns', about: 'One draws and the other guesses' },
        { id: 'speed', name: 'Speed', about: 'As many as you can in three minutes' },
        { id: 'both', name: 'Both at once', about: 'The same prompt for both, then compare' },
        { id: 'finish', name: 'Finish mine', about: 'Swap squiggles. No prompts needed' },
      ]}
      stage={(state, mine, paused) => <Easel {...{ shared, state, mine, paused, tools }} />}
    />
  );
}

/** Tells every new listener what the server said last, so that a part of the game can open without waiting for it. */
function useReplay(shared: SharedRoom, state: State | null): SharedRoom {
  const latest = useLatest(state);
  const { listen: hear } = shared;
  const listen: SharedRoom['listen'] = useCallback(
    (listener) => {
      if (latest.current) listener(latest.current as unknown as GameMessage);
      return hear(listener);
    },
    [hear, latest],
  );
  return { ...shared, listen };
}
