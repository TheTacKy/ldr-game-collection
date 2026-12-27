import { ImageSegmenter } from '@mediapipe/tasks-vision';
import wasmLoaderPath from '@mediapipe/tasks-vision/vision_wasm_module_internal.js?url';
import wasmBinaryPath from '@mediapipe/tasks-vision/vision_wasm_module_internal.wasm?url';
import { firm, guidedUpscale } from './matte';
import type { CutoutReply, CutoutRequest } from './cutout';

// Finds the person and swaps the background, away from the page's own thread.
const MODEL_INPUT = 256;
const scope = self as unknown as { postMessage(message: CutoutReply, transfer?: Transferable[]): void; onmessage: ((e: MessageEvent<CutoutRequest>) => void) | null };

function surface(width: number, height = width, readback = false) {
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d', { willReadFrequently: readback });
  if (!ctx) throw new Error('Canvas is not available');
  return { canvas, ctx };
}
type Surface = ReturnType<typeof surface>;

let segmenter: ImageSegmenter;
let lastTime = 0;
let previous: Float32Array | null = null;
let input: Surface, person: Surface, output: Surface, mask: Surface;

function sized(s: Surface | undefined, width: number, height = width, readback = false): Surface {
  return s && s.canvas.width === width && s.canvas.height === height ? s : surface(width, height, readback);
}

function confidence() {
  // The model needs strictly increasing timestamps.
  lastTime = Math.max(lastTime + 1, performance.now());
  const result = segmenter.segmentForVideo(input.canvas, lastTime);
  const plane = result.confidenceMasks?.at(-1);
  if (!plane) { result.close(); throw new Error('No mask returned'); }
  const copy = { data: plane.getAsFloat32Array().slice(), width: plane.width, height: plane.height };
  result.close();
  return copy;
}

function brightness(ctx: OffscreenCanvasRenderingContext2D, w: number, h: number) {
  const { data } = ctx.getImageData(0, 0, w, h);
  const out = new Float32Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = (0.299 * data[i * 4]! + 0.587 * data[i * 4 + 1]! + 0.114 * data[i * 4 + 2]!) / 255;
  return out;
}

function drawMirrored(ctx: OffscreenCanvasRenderingContext2D, picture: ImageBitmap, size: number) {
  ctx.globalCompositeOperation = 'copy';
  ctx.setTransform(-1, 0, 0, 1, size, 0);
  ctx.drawImage(picture, 0, 0, size, size);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

function compose(picture: ImageBitmap, background: string, photo: boolean) {
  const size = picture.width;
  drawMirrored(input.ctx, picture, MODEL_INPUT);
  const small = confidence();
  let alpha: Float32Array = small.data;
  let w = small.width, h = small.height;

  if (photo) {
    const low = surface(w, h, true), full = surface(size, size, true);
    low.ctx.drawImage(input.canvas, 0, 0, w, h);
    drawMirrored(full.ctx, picture, size);
    alpha = guidedUpscale(small, brightness(low.ctx, w, h), { data: brightness(full.ctx, size, size), width: size, height: size });
    w = h = size;
  } else {
    // Blend with the last frame so the edge doesn't shimmer.
    if (previous?.length === alpha.length) for (let i = 0; i < alpha.length; i++) alpha[i] = alpha[i]! * 0.65 + previous[i]! * 0.35;
    previous = alpha;
  }

  mask = sized(mask, w, h);
  const pixels = mask.ctx.createImageData(w, h);
  for (let i = 0; i < alpha.length; i++) pixels.data[i * 4 + 3] = firm(alpha[i]!) * 255;
  mask.ctx.putImageData(pixels, 0, 0);

  person = sized(person, size);
  drawMirrored(person.ctx, picture, size);
  person.ctx.globalCompositeOperation = 'destination-in';
  person.ctx.imageSmoothingQuality = 'high';
  person.ctx.drawImage(mask.canvas, 0, 0, size, size);

  output = sized(output, size);
  output.ctx.fillStyle = background;
  output.ctx.fillRect(0, 0, size, size);
  output.ctx.drawImage(person.canvas, 0, 0);
}

async function load() {
  const create = (delegate: 'GPU' | 'CPU') =>
    ImageSegmenter.createFromOptions({ wasmLoaderPath, wasmBinaryPath }, {
      baseOptions: { modelAssetPath: '/models/selfie_segmenter.tflite', delegate },
      runningMode: 'VIDEO', outputConfidenceMasks: true, outputCategoryMask: false,
    });
  input = surface(MODEL_INPUT);
  input.ctx.fillRect(0, 0, MODEL_INPUT, MODEL_INPUT);
  // The first run is by far the slowest, so do it now rather than on the first real frame.
  try { segmenter = await create('GPU'); confidence(); }
  catch { segmenter = await create('CPU'); confidence(); }
}

scope.onmessage = async ({ data }) => {
  try {
    if (data.type === 'load') {
      await load();
      return scope.postMessage({ id: data.id });
    }
    compose(data.picture, data.background, data.type === 'photo');
    data.picture.close();
    if (data.type === 'photo') return scope.postMessage({ id: data.id, blob: await output.canvas.convertToBlob({ type: 'image/jpeg', quality: 0.93 }) });
    const frame = output.canvas.transferToImageBitmap();
    scope.postMessage({ id: data.id, frame }, [frame]);
  } catch (error) {
    scope.postMessage({ id: data.id, error: String(error) });
  }
};
