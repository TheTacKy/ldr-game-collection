import type { ReactNode } from 'react';
import { LiveVideo } from '../camera/LiveVideo';

interface Props {
  /** Whose picture it is, or nothing while nobody is there. */
  name?: string;
  track: MediaStreamTrack | null;
  mirrored?: boolean;
  /** Shown while there's no picture. */
  message: string;
  children?: ReactNode;
}

/** One person's live picture, with their name on it. */
export function PersonVideo({ name, track, mirrored, message, children }: Props) {
  return (
    <div className="person-video">
      {track ? (
        <LiveVideo track={track} mirrored={mirrored} label={`${name}, live`} />
      ) : (
        <p className="person-message">{message}</p>
      )}
      {name && <p className="person-name">{name}</p>}
      {children}
    </div>
  );
}
