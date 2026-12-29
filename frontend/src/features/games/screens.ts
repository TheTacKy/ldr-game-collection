import type { ComponentType } from 'react';
import type { Camera } from '../camera/useCamera';
import type { SharedRoom } from '../room/useRoom';
import { Photobooth } from './photobooth/Photobooth';

/** What every game is given. */
export interface GameProps {
  shared: SharedRoom;
  camera: Camera;
  /** The room's title. */
  title: string;
  isHost: boolean;
  /** Goes back to the space, for both. */
  onLeave: () => void;
}

/** Which component shows which game, by the id it has on the server. */
export const SCREENS: Record<string, ComponentType<GameProps>> = { photobooth: Photobooth };
