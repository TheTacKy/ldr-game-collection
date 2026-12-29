import type { Camera } from '../camera/useCamera';
import type { SharedRoom } from '../room/useRoom';

/** What every game is given. */
export interface GameProps {
  shared: SharedRoom;
  camera: Camera;
  title: string;
  isHost: boolean;
  onLeave: () => void;
}
