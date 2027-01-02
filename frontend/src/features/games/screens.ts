import type { ComponentType } from 'react';
import type { Camera } from '../camera/useCamera';
import type { SharedRoom } from '../room/useRoom';
import { perfSpan } from '../../shared/lib/perf';

/** A game's page, which is only downloaded when it's needed. */
export interface LazyGame {
  /** Starts the download, or waits for the one that's under way. */
  load: () => Promise<void>;
  /** The page, once it's here. */
  ready: () => ComponentType<GameProps> | null;
}
export function lazyGame(id: string, fetch: () => Promise<ComponentType<GameProps>>): LazyGame {
  let page: ComponentType<GameProps> | null = null,
    loading: Promise<void> | null = null;
  const load = async () => {
    const done = perfSpan(`game.chunk.${id}`);
    try {
      page = await fetch();
      done('ready');
    } catch (error) {
      loading = null;
      done('error');
      throw error;
    }
  };
  return { load: () => (loading ??= load()), ready: () => page };
}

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
export const SCREENS: Record<string, LazyGame> = {
  cards: lazyGame('cards', () => import('./cards/QuestionCards').then((m) => m.QuestionCards)),
  four: lazyGame('four', () => import('./four/FourInARow').then((m) => m.FourInARow)),
  memory: lazyGame('memory', () => import('./memory/MemoryMatch').then((m) => m.MemoryMatch)),
  quiz: lazyGame('quiz', () => import('./quiz/Quiz').then((m) => m.Quiz)),
  charades: lazyGame('charades', () => import('./charades/Charades').then((m) => m.Charades)),
  drawing: lazyGame('drawing', () => import('./drawing/DrawAndGuess').then((m) => m.DrawAndGuess)),
  photobooth: lazyGame('photobooth', () => import('./photobooth/Photobooth').then((m) => m.Photobooth)),
};
