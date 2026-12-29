import { useEffect, useRef } from 'react';

/** A camera's picture, mirrored for your own so it moves the way a mirror does. */
export function LiveVideo({ track, mirrored, label }: { track: MediaStreamTrack; mirrored?: boolean; label: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current!;
    video.srcObject = new MediaStream([track]);
    video.play().catch(() => undefined);
    return () => {
      video.srcObject = null;
    };
  }, [track]);
  return (
    <video
      ref={ref}
      className={`live-video${mirrored ? ' is-mirrored' : ''}`}
      playsInline
      muted
      aria-label={label}
      tabIndex={-1}
    />
  );
}
