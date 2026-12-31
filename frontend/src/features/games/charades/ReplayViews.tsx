import { useRef, useState, type MouseEvent } from 'react';
import { extensionOf, type Clip } from './replays';
import type { ReplaysHandle } from './useReplays';

interface ChoiceProps {
  replays: ReplaysHandle;
  theirName: string;
  /** Nothing can be agreed to while somebody is away, but either can always stop it. */
  paused: boolean;
  /** This person's own connection is lost. */
  lost: boolean;
  /** The game has ended, so the clips are there to watch. */
  over: boolean;
}

/** Asks for replays, answers when the other person asked, and says when it is recording. */
export function ReplayChoice({ replays, theirName, paused, lost, over }: ChoiceProps) {
  const { able, on, mine, theyAsked, recording, sign, stopping, waiting, atStake, clips, agree, refuse } = replays;
  if (!able) return null;
  // A clicked button lets go of the keyboard, or the space bar would press it again.
  const press = (run: () => void) => (e: MouseEvent<HTMLButtonElement>) => {
    if (e.detail) e.currentTarget.blur();
    run();
  };
  const words = stopping
    ? waiting
      ? `Stopped here. ${theirName}’s side may record until it hears this, then its clips go.`
      : lost
        ? `Stopped here. ${theirName}’s side stops, and its clips go, once you’re reconnected.`
        : 'Stopping for both of you…'
    : recording
      ? 'Recording for your replay'
      : sign
        ? `Paused here. ${theirName}’s side may still be recording`
        : on
          ? 'Replays are on'
          : mine
            ? `Replays start if ${theirName} says yes too`
            : theyAsked
              ? `${theirName} wants to record replays`
              : 'Want replays of the acting?';
  return (
    <div className="replay-choice">
      <p role="status" data-recording={sign || recording || undefined}>
        {words}
      </p>
      {mine ? (
        <button type="button" className="button small" onClick={press(refuse)}>
          {atStake || sign ? 'Stop and delete for both' : on ? 'Turn off' : 'Never mind'}
        </button>
      ) : null}
      {mine && over && !!clips.length && (
        <p className="game-note">
          Download any you want to keep. They’re deleted for both of you when either of you stops replays, plays again
          or goes back.
        </p>
      )}
      {!mine && !stopping && (
        <>
          <button type="button" className="button small" disabled={paused} onClick={press(agree)}>
            {theyAsked ? 'Yes, record us' : 'Record replays'}
          </button>
          <p className="game-note">
            Only if you both say yes, and with no sound. Clips stay on your own devices until either of you stops
            replays, plays again or goes back.
          </p>
        </>
      )}
    </div>
  );
}

/** One prompt's clip, to watch or to keep. */
export function ReplayClip({ clip: { index, blob, url } }: { clip: Clip }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const toggle = () => {
    const video = ref.current!;
    if (playing) return video.pause();
    video.play().catch(() => setPlaying(false));
  };
  return (
    <div className="replay">
      <video
        ref={ref}
        src={url}
        muted
        playsInline
        preload="auto"
        tabIndex={-1}
        aria-label={`Clip ${index + 1}`}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
      />
      <div className="replay-actions">
        <button
          type="button"
          className="button small"
          aria-label={`${playing ? 'Pause' : 'Play'} clip ${index + 1}`}
          onClick={toggle}
        >
          {playing ? 'Pause' : 'Play'}
        </button>
        {/* A link, because it should work while the other person is away and everything else waits. */}
        <a
          className="button small"
          href={url}
          download={`charades-${index + 1}.${extensionOf(blob.type)}`}
          aria-label={`Download clip ${index + 1}`}
        >
          Download
        </a>
      </div>
    </div>
  );
}
