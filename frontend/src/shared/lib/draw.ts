/** Something with a picture in it, and that picture's real size. */
export interface Source {
  image: CanvasImageSource;
  width: number;
  height: number;
}
export const fromVideo = (video: HTMLVideoElement): Source => ({
  image: video,
  width: video.videoWidth,
  height: video.videoHeight,
});

/**
 * Fills a square canvas with pictures next to each other, mirrored like a real
 * mirror. One picture fills it alone; several are for devices that can't cut
 * people out.
 */
export function drawColumns(canvas: HTMLCanvasElement, sources: readonly Source[]) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const column = canvas.width / sources.length,
    height = canvas.height;
  sources.forEach(({ image, width: w, height: h }, i) => {
    const scale = Math.max(column / w, height / h),
      cropW = column / scale,
      cropH = height / scale;
    ctx.setTransform(-1, 0, 0, 1, column * (i + 1), 0);
    ctx.drawImage(image, (w - cropW) / 2, (h - cropH) / 2, cropW, cropH, 0, 0, column, height);
  });
  ctx.resetTransform();
}

/** Copies the middle square of the current camera frame, `size` pixels wide. */
export function grabSquare(video: HTMLVideoElement, size: number): Promise<ImageBitmap> {
  const { videoWidth: w, videoHeight: h } = video;
  const side = Math.min(w, h);
  return createImageBitmap(video, (w - side) / 2, (h - side) / 2, side, side, {
    resizeWidth: size,
    resizeHeight: size,
    resizeQuality: 'medium',
  });
}

export function makeCanvas(width: number, height = width) {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width, height });
  return canvas;
}

/**
 * Encodes right away. canvas.toBlob waits for an idle moment in Chrome, which
 * can take two seconds while the camera preview or an animation is running.
 */
export async function toBlob(canvas: HTMLCanvasElement, quality = 0.93): Promise<Blob> {
  const url = canvas.toDataURL('image/jpeg', quality);
  if (!url.startsWith('data:image/jpeg')) throw new Error('Could not save the picture');
  return (await fetch(url)).blob();
}

export function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason);
    const stop = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', stop);
      resolve();
    }, ms);
    signal.addEventListener('abort', stop, { once: true });
  });
}
export const waitUntil = (time: number, signal: AbortSignal) => wait(Math.max(0, time - Date.now()), signal);
