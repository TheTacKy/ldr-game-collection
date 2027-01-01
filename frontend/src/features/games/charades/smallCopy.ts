const LONGEST = 640;
const PER_SECOND = 15;

export interface Copy {
  track: MediaStreamTrack;
  stop: () => void;
}
export function sizeFor({ width = 640, height = 360 }: MediaTrackSettings) {
  const scale = Math.min(1, LONGEST / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/**
 * The same picture, drawn small a few times a second. A recorder that is fed a camera directly holds on to its frames,
 * and after some seconds the camera almost stops, in the call too.
 */
export function smallCopy(track: MediaStreamTrack): Copy {
  const canvas = Object.assign(document.createElement('canvas'), sizeFor(track.getSettings()));
  const draw = canvas.getContext('2d')!;
  const [copy] = canvas.captureStream(PER_SECOND).getVideoTracks();
  const video = Object.assign(document.createElement('video'), {
    muted: true,
    playsInline: true,
    className: 'camera',
  });
  video.srcObject = new MediaStream([track]);
  video.setAttribute('aria-hidden', 'true');
  document.body.append(video); // Safari doesn't play a video that isn't on the page.
  video.play().catch(() => undefined);
  const timer = setInterval(() => {
    if (video.videoWidth) draw.drawImage(video, 0, 0, canvas.width, canvas.height);
  }, 1000 / PER_SECOND);
  return {
    track: copy!,
    stop() {
      clearInterval(timer);
      copy!.stop();
      video.srcObject = null;
      video.remove();
    },
  };
}
