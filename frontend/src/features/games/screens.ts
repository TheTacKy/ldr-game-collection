import type { ComponentType } from 'react';
import type { Camera } from '../camera/useCamera';
import type { SharedRoom } from '../room/useRoom';
import { QuestionCards } from './cards/QuestionCards';
import { Charades } from './charades/Charades';
import { DrawAndGuess } from './drawing/DrawAndGuess';
import { FourInARow } from './four/FourInARow';
import { MemoryMatch } from './memory/MemoryMatch';
import { Photobooth } from './photobooth/Photobooth';
import { Quiz } from './quiz/Quiz';

/** What every game is given. */
export interface GameProps {
  shared: SharedRoom;
  camera: Camera;
  /** The room's title. */
  title: string;
  isHost: boolean;
  /** The game has ended without this person, and is only open so that they can save what they made. */
  over: boolean;
  /** Says whether there is something to lose, so that the game stays open if it ends. */
  onUnsaved: (unsaved: boolean) => void;
  /** Goes back to the space, for both. */
  onLeave: () => void;
}

/** Which component shows which game, by the id it has on the server. */
export const SCREENS: Record<string, ComponentType<GameProps>> = {
  cards: QuestionCards,
  four: FourInARow,
  memory: MemoryMatch,
  quiz: Quiz,
  charades: Charades,
  drawing: DrawAndGuess,
  photobooth: Photobooth,
};
