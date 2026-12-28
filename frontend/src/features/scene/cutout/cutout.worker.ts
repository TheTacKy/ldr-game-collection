import { ImageSegmenter } from '@mediapipe/tasks-vision';
import wasmLoaderPath from '@mediapipe/tasks-vision/vision_wasm_module_internal.js?url';
import wasmBinaryPath from '@mediapipe/tasks-vision/vision_wasm_module_internal.wasm?url';
import { firm, guidedUpscale } from './matte';
import type { CutoutReply, CutoutRequest, PictureLayer } from './cutout';
import { ORIGINAL } from '../scene';

// Cuts people out and builds the scene, away from the page's own thread.
const MODEL_INPUT = 256;
/** Seen only while the person whose room it is has no picture yet. */
const NO_ROOM = '#e5e8e8';
const scope = self as unknown as {
  postMessage(message: CutoutReply, transfer?: Transferable[]): void;
  onmessage: ((e: MessageEvent<CutoutRequest>) => void) | null;
  ModuleFactory: unknown;
};

function surface(width: number, height = width, readback = false) {
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d', { willReadFrequently: readback });
  if (!ctx) throw new Error('Canvas is not available');
  return { canvas, ctx };
}
type Surface = ReturnType<typeof surface>;

let segmenter: ImageSegmenter;
/** Every picture waits for this, because the model may have to start again. */
let ready: Promise<void>;
let lastTime = 0;
/** Each person's last mask, to keep their edge steady. */
const previous = new Map<string, Float32Array>();
let input: Surface, person: Surface, output: Surface, mask: Surface;

function sized(s: Surface | undefined, width: number, height = width, readback = false): Surface {
  return s && s.canvas.width === width && s.canvas.height === height ? s : surface(width, height, readback);
}

function confidence() {
  // The model needs strictly increasing timestamps.
  lastTime = Math.max(lastTime + 1, performance.now());
  const result = segmenter.segmentForVideo(input.canvas, lastTime);
  const plane = result.confidenceMasks?.at(-1);
  if (!plane) {
    result.close();
    throw new Error('No mask returned');
  }
  const copy = { data: plane.getAsFloat32Array().slice(), width: plane.width, height: plane.height };
  result.close();
  return copy;
}

function brightness(ctx: OffscreenCanvasRenderingContext2D, w: number, h: number) {
  const { data } = ctx.getImageData(0, 0, w, h);
  const out = new Float32Array(w * h);
  for (let i = 0; i < out.length; i++)
    out[i] = (0.299 * data[i * 4]! + 0.587 * data[i * 4 + 1]! + 0.114 * data[i * 4 + 2]!) / 255;
  return out;
}

function drawMirrored(
  ctx: OffscreenCanvasRenderingContext2D,
  picture: CanvasImageSource,
  size: number,
  left = 0,
  top = 0,
) {
  ctx.setTransform(-1, 0, 0, 1, left + size, top);
  ctx.drawImage(picture, 0, 0, size, size);
  ctx.resetTransform();
}

/** The preview's mask: small and quick, blended with the last frame so the edge doesn't shimmer. */
function quickMask(id: string) {
  const { data, width, height } = confidence();
  const last = previous.get(id);
  if (last?.length === data.length) for (let i = 0; i < data.length; i++) data[i] = data[i]! * 0.65 + last[i]! * 0.35;
  previous.set(id, data);
  return { data, width, height };
}
/** A photo's mask: enlarged to full size, following the real edges in the picture. */
function carefulMask(picture: ImageBitmap) {
  const small = confidence(),
    size = picture.width;
  const low = surface(small.width, small.height, true),
    full = surface(size, size, true);
  low.ctx.drawImage(input.canvas, 0, 0, small.width, small.height);
  drawMirrored(full.ctx, picture, size);
  const guide = { data: brightness(full.ctx, size, size), width: size, height: size };
  return {
    data: guidedUpscale(small, brightness(low.ctx, small.width, small.height), guide),
    width: size,
    height: size,
  };
}

/** Leaves one person, mirrored and without what's behind them, on the `person` canvas. */
function cutOut({ id, picture }: PictureLayer, photo: boolean) {
  const size = picture.width;
  drawMirrored(input.ctx, picture, MODEL_INPUT);
  const { data, width, height } = photo ? carefulMask(picture) : quickMask(id);
  mask = sized(mask, width, height);
  const pixels = mask.ctx.createImageData(width, height);
  for (let i = 0; i < data.length; i++) pixels.data[i * 4 + 3] = firm(data[i]!) * 255;
  mask.ctx.putImageData(pixels, 0, 0);

  // Shared by people of different sizes, so it only ever grows.
  if (!person || person.canvas.width < size) person = surface(size);
  person.ctx.globalCompositeOperation = 'copy';
  drawMirrored(person.ctx, picture, size);
  person.ctx.globalCompositeOperation = 'destination-in';
  person.ctx.imageSmoothingQuality = 'high';
  person.ctx.drawImage(mask.canvas, 0, 0, size, size);
}

function compose(layers: PictureLayer[], background: string, size: number, photo: boolean) {
  output = sized(output, size);
  output.ctx.fillStyle = background === ORIGINAL ? NO_ROOM : background;
  output.ctx.fillRect(0, 0, size, size);
  for (const layer of layers) {
    const width = layer.place.size * size,
      left = layer.place.x * size - width / 2,
      top = layer.place.y * size - width;
    if (layer.cut) {
      cutOut(layer, photo);
      const own = layer.picture.width;
      output.ctx.drawImage(person.canvas, 0, 0, own, own, left, top, width, width);
    } else drawMirrored(output.ctx, layer.picture, width, left, top);
    layer.picture.close();
  }
  for (const id of previous.keys()) if (!photo && !layers.some((l) => l.id === id)) previous.delete(id);
}

async function load() {
  const canvas = new OffscreenCanvas(1, 1);
  const create = async (delegate: 'GPU' | 'CPU') => {
    // MediaPipe uses this up each time, and its own import of the same script only sets it once.
    scope.ModuleFactory = (await import(/* @vite-ignore */ wasmLoaderPath)).default;
    return ImageSegmenter.createFromOptions(
      { wasmLoaderPath, wasmBinaryPath },
      {
        canvas: delegate === 'GPU' ? canvas : undefined,
        baseOptions: { modelAssetPath: '/models/selfie_segmenter.tflite', delegate },
        runningMode: 'VIDEO',
        outputConfidenceMasks: true,
        outputCategoryMask: false,
      },
    );
  };
  input = surface(MODEL_INPUT);
  input.ctx.fillRect(0, 0, MODEL_INPUT, MODEL_INPUT);
  // The first run is by far the slowest, so do it now rather than on the first real frame.
  try {
    segmenter = await create('GPU');
    confidence();
    // Phones may take the graphics away from a page in the background. MediaPipe
    // doesn't notice, and from then on finds nobody in any picture.
    canvas.addEventListener('webglcontextlost', restart, { once: true });
  } catch {
    segmenter = await create('CPU');
    confidence();
  }
}

function start() {
  ready = load();
  ready.catch(() => undefined); // Reported to whoever asks for the next picture.
}

function restart() {
  try {
    segmenter.close();
  } catch {
    /* Its graphics are already gone. */
  }
  start();
}

scope.onmessage = async ({ data }) => {
  try {
    if (data.type === 'load') {
      start();
      await ready;
      return scope.postMessage({ id: data.id });
    }
    await ready;
    compose(data.layers, data.background, data.size, data.type === 'photo');
    if (data.type === 'photo')
      return scope.postMessage({
        id: data.id,
        blob: await output.canvas.convertToBlob({ type: 'image/jpeg', quality: 0.93 }),
      });
    const frame = output.canvas.transferToImageBitmap();
    scope.postMessage({ id: data.id, frame }, [frame]);
  } catch (error) {
    scope.postMessage({ id: data.id, error: String(error) });
  }
};
