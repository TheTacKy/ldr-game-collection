import { waitUntil } from '../../../../shared/lib/draw';
import type { Start } from '../messages';

/** How long before each flash is kept. */
const BEFORE_MS = 2000;
const PICTURES_A_SECOND = 30;
const BITS_A_SECOND = 2_500_000;

/**
 * Films the live picture for a moment before each flash, all in one clip without sound. Null if this browser can't,
 * if anything goes wrong, or if it's called off before the last flash.
 */
export async function recordClip(
  canvas: HTMLCanvasElement,
  { at, every, count }: Pick<Start, 'at' | 'every' | 'count'>,
  photos: number,
  signal: AbortSignal,
): Promise<Blob | null> {
  if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) return null;
  let stream: MediaStream | null = null,
    recorder: MediaRecorder | null = null;
  const letGo = () => {
    try {
      if (recorder && recorder.state !== 'inactive') recorder.stop();
    } finally {
      stream?.getTracks().forEach((track) => track.stop());
      stream = null;
    }
  };
  try {
    const parts: Blob[] = [];
    let stopped: Promise<void> | null = null;
    for (let i = 0; i < photos; i++) {
      const flash = at + i * every + count * 1000;
      await waitUntil(flash - BEFORE_MS, signal);
      if (recorder) recorder.resume();
      else {
        stream = canvas.captureStream(PICTURES_A_SECOND);
        const made = new MediaRecorder(stream, { videoBitsPerSecond: BITS_A_SECOND });
        recorder = made;
        made.ondataavailable = ({ data }) => parts.push(data);
        stopped = new Promise((resolve) => (made.onstop = () => resolve()));
        made.start();
      }
      await waitUntil(flash, signal);
      if (i < photos - 1) recorder.pause();
    }
    letGo();
    await stopped;
    const clip = new Blob(parts, { type: recorder?.mimeType });
    return clip.size ? clip : null;
  } catch {
    return null;
  } finally {
    letGo();
  }
}

export const clipName = (clip: Blob) => `photobooth-clip.${clip.type.includes('mp4') ? 'mp4' : 'webm'}`;
