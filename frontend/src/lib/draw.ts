/** Draws the middle square of the camera picture, mirrored, filling `canvas`. */
export function drawSquare(video: HTMLVideoElement, canvas: HTMLCanvasElement) {
  const { videoWidth: w, videoHeight: h } = video;
  const ctx = canvas.getContext('2d');
  if (!ctx || !w || !h) return false;
  const side = Math.min(w, h);
  ctx.save();
  ctx.translate(canvas.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, (w - side) / 2, (h - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
  ctx.restore();
  return true;
}

export function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason);
    const stop = () => { clearTimeout(timer); reject(signal.reason); };
    const timer = setTimeout(() => { signal.removeEventListener('abort', stop); resolve(); }, ms);
    signal.addEventListener('abort', stop, { once: true });
  });
}

/** Copies the middle square of the current camera frame, `size` pixels wide. */
export function grabSquare(video: HTMLVideoElement, size: number): Promise<ImageBitmap> {
  const { videoWidth: w, videoHeight: h } = video;
  const side = Math.min(w, h);
  return createImageBitmap(video, (w - side) / 2, (h - side) / 2, side, side, { resizeWidth: size, resizeHeight: size, resizeQuality: 'medium' });
}
