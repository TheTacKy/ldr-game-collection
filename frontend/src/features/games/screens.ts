import { lazy, type ComponentType } from 'react';
import type { Camera } from '../camera/useCamera';
import type { SharedRoom } from '../room/useRoom';
import { perfSpan } from '../../shared/lib/perf';

export const lazyGame = (id: string, load: () => Promise<ComponentType<GameProps>>) =>
  lazy(() => {
    const done = perfSpan(`game.chunk.${id}`);
    return load().then(
      (module) => {
        done('ready');
        return { default: module };
      },
      (error) => {
        done('error');
        throw error;
      },
    );
  });

/** What every game is given. */
export interface GameProps {
  shared: SharedRoom;
  camera: Camera;
  /** The room's title. */
  title: string;
  isHost: boolean;
  /** The game has ended without this person, and is only open so that they can save what they made. */
  over: boolean;
  /**
   * Says what would be lost by leaving, as a sentence, or '' for nothing. The game also stays open for it when the
   * other person goes, unless `stays` is false.
   */
  onUnsaved: (lost: string, stays?: boolean) => void;
  /** Goes back to the space, for both. */
  onLeave: () => void;
}

/** Which component shows which game, by the id it has on the server. */
export const SCREENS: Record<string, ComponentType<GameProps>> = {
  cards: lazyGame('cards', () => import('./cards/QuestionCards').then((m) => m.QuestionCards)),
  four: lazyGame('four', () => import('./four/FourInARow').then((m) => m.FourInARow)),
  memory: lazyGame('memory', () => import('./memory/MemoryMatch').then((m) => m.MemoryMatch)),
  quiz: lazyGame('quiz', () => import('./quiz/Quiz').then((m) => m.Quiz)),
  charades: lazyGame('charades', () => import('./charades/Charades').then((m) => m.Charades)),
  drawing: lazyGame('drawing', () => import('./drawing/DrawAndGuess').then((m) => m.DrawAndGuess)),
  photobooth: lazyGame('photobooth', () => import('./photobooth/Photobooth').then((m) => m.Photobooth)),
};
