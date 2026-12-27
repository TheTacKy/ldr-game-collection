import type { ImageSegmenter } from '@mediapipe/tasks-vision';
import { firm, guidedUpscale } from './matte';

const MODEL_INPUT = 256;

function makeCanvas(size: number) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas is not available');
  return { canvas, ctx };
}

function brightness(ctx: CanvasRenderingContext2D, w: number, h: number): Float32Array {
  const { data } = ctx.getImageData(0, 0, w, h);
  const out = new Float32Array(w * h);
  for (let i = 0; i < out.length; i++) {
    out[i] = (0.299 * data[i * 4]! + 0.587 * data[i * 4 + 1]! + 0.114 * data[i * 4 + 2]!) / 255;
  }
  return out;
}

/** Finds the person in a square picture and replaces what is behind them. Runs entirely on this device. */
export class Cutout {
  private input = makeCanvas(MODEL_INPUT);
  private mask = makeCanvas(MODEL_INPUT);
  private person = makeCanvas(MODEL_INPUT);
  private previous: Float32Array | null = null;
  private lastTime = 0;

  private constructor(private segmenter: ImageSegmenter) {}

  static async load(): Promise<Cutout> {
    const { FilesetResolver, ImageSegmenter } = await import('@mediapipe/tasks-vision');
    const files = await FilesetResolver.forVisionTasks('/wasm');
    const create = (delegate: 'GPU' | 'CPU') =>
      ImageSegmenter.createFromOptions(files, {
        baseOptions: { modelAssetPath: '/models/selfie_segmenter.tflite', delegate },
        runningMode: 'VIDEO',
        outputConfidenceMasks: true,
        outputCategoryMask: false,
      });
    return new Cutout(await create('GPU').catch(() => create('CPU')));
  }

  private confidence(source: HTMLCanvasElement) {
    this.input.ctx.drawImage(source, 0, 0, MODEL_INPUT, MODEL_INPUT);
    // The model needs strictly increasing timestamps.
    this.lastTime = Math.max(this.lastTime + 1, performance.now());
    const result = this.segmenter.segmentForVideo(this.input.canvas, this.lastTime);
    const mask = result.confidenceMasks?.at(-1);
    if (!mask) { result.close(); throw new Error('No mask returned'); }
    const plane = { data: mask.getAsFloat32Array().slice(), width: mask.width, height: mask.height };
    result.close();
    return plane;
  }

  /** Repaints `target` in place with `background` behind the person. */
  apply(target: HTMLCanvasElement, background: string, quality: 'live' | 'photo') {
    const size = target.width;
    const small = this.confidence(target);
    let alpha: Float32Array, aw = small.width, ah = small.height;

    if (quality === 'photo') {
      const guideLow = makeCanvas(aw);
      guideLow.canvas.height = ah;
      guideLow.ctx.drawImage(target, 0, 0, aw, ah);
      const ctx = target.getContext('2d')!;
      alpha = guidedUpscale(small, brightness(guideLow.ctx, aw, ah), { data: brightness(ctx, size, size), width: size, height: size });
      aw = ah = size;
    } else {
      alpha = small.data;
      // Blend with the last frame so the edge doesn't shimmer.
      if (this.previous?.length === alpha.length) {
        for (let i = 0; i < alpha.length; i++) alpha[i] = alpha[i]! * 0.65 + this.previous[i]! * 0.35;
      }
      this.previous = alpha;
    }

    const { canvas: maskCanvas, ctx: maskCtx } = this.mask;
    if (maskCanvas.width !== aw || maskCanvas.height !== ah) { maskCanvas.width = aw; maskCanvas.height = ah; }
    const pixels = maskCtx.createImageData(aw, ah);
    for (let i = 0; i < alpha.length; i++) pixels.data[i * 4 + 3] = firm(alpha[i]!) * 255;
    maskCtx.putImageData(pixels, 0, 0);

    const { canvas: person, ctx: personCtx } = this.person;
    if (person.width !== size) person.width = person.height = size;
    personCtx.globalCompositeOperation = 'copy';
    personCtx.drawImage(target, 0, 0);
    personCtx.globalCompositeOperation = 'destination-in';
    personCtx.imageSmoothingQuality = 'high';
    personCtx.drawImage(maskCanvas, 0, 0, size, size);

    const out = target.getContext('2d')!;
    out.fillStyle = background;
    out.fillRect(0, 0, size, size);
    out.drawImage(person, 0, 0);
  }

  close() { this.segmenter.close(); }
}
