import { useContext } from 'react';
import { Media } from '../../camera/MediaControls';
import type { SharedRoom } from '../../room/useRoom';
import { playersOf } from '../frame/players';

interface Props {
  shared: SharedRoom;
  /** This person isn’t meant to speak right now. */
  silent?: boolean;
}

/** Guessing is out loud, so says when somebody can’t be heard. */
export function MicNote({ shared: { news, me }, silent }: Props) {
  const mic = useContext(Media)?.mic;
  const { other, theirName } = playersOf(news?.people ?? [], me);
  if (!silent && mic && mic.state !== 'on' && mic.state !== 'starting')
    return (
      <div className="mic-note">
        <p role="status">Your mic is off, so {theirName} can’t hear you</p>
        <button type="button" className="button small" onClick={mic.toggle}>
          Turn on mic
        </button>
      </div>
    );
  return other && !other.mic ? (
    <p className="mic-note" role="status">
      {theirName}’s mic is off
    </p>
  ) : null;
}
