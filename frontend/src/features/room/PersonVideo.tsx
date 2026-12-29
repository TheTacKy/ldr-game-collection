import { LiveVideo } from '../camera/LiveVideo';

interface Props {
  /** Whose picture it is, or nothing while nobody is there. */
  name?: string;
  track: MediaStreamTrack | null;
  mirrored?: boolean;
  /** Their microphone is off. */
  muted?: boolean;
  /** Shown while there's no picture. */
  message: string;
}

/** One person's live picture, with their name on it. */
export function PersonVideo({ name, track, mirrored, muted, message }: Props) {
  return (
    <div className="person-video">
      {track ? (
        <LiveVideo track={track} mirrored={mirrored} label={`${name}, live`} />
      ) : (
        <p className="person-message">{message}</p>
      )}
      {name && (
        <p className="person-name">
          {name}
          {muted && ' · Mic off'}
        </p>
      )}
    </div>
  );
}
