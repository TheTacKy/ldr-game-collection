import { makeCanvas } from '../../../shared/lib/draw';
import { flood } from './flood';
import { PAGE, shown, trace, type Stroke } from './strokes';

/** A copy of the picture is kept after every this many fills, so that undoing one doesn't repeat them all. */
const KEEP_EVERY = 10;
const ROUND = Math.PI * 2;

const isSame = (a: Stroke, b: Stroke) =>
  a.tool === b.tool &&
  a.color === b.color &&
  a.width === b.width &&
  a.alpha === b.alpha &&
  a.points.length === b.points.length &&
  a.points.every((n, i) => n === b.points[i]);
const startsWith = (strokes: readonly Stroke[], start: readonly Stroke[]) =>
  start.length <= strokes.length && start.every((s, i) => isSame(s, strokes[i]!));
const copyOf = (stroke: Stroke): Stroke => ({ ...stroke, points: [...stroke.points] });

/** Draws strokes on a page of its own, at full size because fills need its pixels, and then copies that page. */
export class Painter {
  /** The finished strokes, which are the ones in `done`. */
  private picture: CanvasRenderingContext2D;
  private done: Stroke[] = [];
  private kept: { done: Stroke[]; picture: CanvasRenderingContext2D }[] = [];
  /** Everything: the picture, the stroke still being drawn, and the squiggle. */
  private whole: CanvasRenderingContext2D;
  private given: Stroke[] = [];

  /** Without `paper` the page is see-through, and what's drawn goes over whatever is there already. */
  constructor(
    private size: { width: number; height: number } = PAGE,
    private paper: string | null = '#ffffff',
  ) {
    this.picture = this.newPage();
    this.whole = this.newPage();
    this.copy(null, this.picture);
  }

  /** `given` is somebody else's squiggle. It stays on top, so that it can't be rubbed out. */
  draw(ctx: CanvasRenderingContext2D, strokes: readonly Stroke[], given: readonly Stroke[] = []) {
    const { picture, whole } = this;
    const all = shown(strokes),
      last = all.at(-1);
    if (given.length !== this.given.length || !startsWith(given, this.given)) {
      this.given = given.map(copyOf);
      this.kept = [];
      this.goBack();
    } else if (!startsWith(all, this.done)) {
      this.kept = this.kept.filter(({ done }) => startsWith(all, done));
      this.goBack();
    }
    // The last stroke may still change, unless it's a fill.
    const finished = last && last.tool !== 'fill' ? all.length - 1 : all.length;
    while (this.done.length < finished) this.finish(all[this.done.length]!);

    this.copy(picture, whole);
    if (last && this.done.length < all.length) this.ink(whole, last);
    for (const stroke of this.given) this.ink(whole, stroke);
    ctx.drawImage(whole.canvas, 0, 0, this.size.width, this.size.height);
  }

  private newPage() {
    const { width, height } = this.size;
    return makeCanvas(width, height).getContext('2d', { willReadFrequently: true })!;
  }
  /** Replaces a page with another one, or with an empty one. */
  private copy(from: CanvasRenderingContext2D | null, to: CanvasRenderingContext2D) {
    const { width, height } = this.size;
    to.clearRect(0, 0, width, height);
    if (from) to.drawImage(from.canvas, 0, 0);
    else if (this.paper !== null) {
      to.fillStyle = this.paper;
      to.fillRect(0, 0, width, height);
    }
  }
  /** To the last picture kept, or to the start. */
  private goBack() {
    const last = this.kept.at(-1);
    this.copy(last?.picture ?? null, this.picture);
    this.done = [...(last?.done ?? [])];
  }

  private finish(stroke: Stroke) {
    if (stroke.tool === 'fill') this.fill(stroke);
    else this.ink(this.picture, stroke);
    this.done.push(copyOf(stroke));
    if (stroke.tool !== 'fill' || this.done.filter((s) => s.tool === 'fill').length % KEEP_EVERY) return;
    const picture = this.newPage();
    this.copy(this.picture, picture);
    this.kept.push({ done: [...this.done], picture });
  }

  private ink(ctx: CanvasRenderingContext2D, { tool, color, width, alpha, points }: Stroke) {
    const erases = tool === 'eraser',
      [x, y, x2, y2] = points as [number, number, number, number];
    ctx.save();
    if (erases && this.paper === null) ctx.globalCompositeOperation = 'destination-out';
    ctx.globalAlpha = erases ? 1 : alpha / 100;
    ctx.fillStyle = ctx.strokeStyle = erases ? (this.paper ?? '#000000') : color;
    ctx.lineWidth = width;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath();
    // Browsers skip lines without length, so a click has to be drawn as a dot.
    const isDot = points.every((n, i) => n === points[i % 2]);
    if (isDot) ctx.arc(x, y, width / 2, 0, ROUND);
    else if (tool === 'box' || tool === 'solidBox') ctx.rect(x, y, x2 - x, y2 - y);
    else if (tool === 'oval' || tool === 'solidOval')
      ctx.ellipse((x + x2) / 2, (y + y2) / 2, Math.abs(x2 - x) / 2, Math.abs(y2 - y) / 2, 0, 0, ROUND);
    else trace(ctx, points);
    // All at once, so that a see-through line isn't darker where it crosses itself.
    if (isDot || tool === 'solidBox' || tool === 'solidOval') ctx.fill();
    else ctx.stroke();
    ctx.restore();
  }

  private fill({ color, alpha, points: [x, y] }: Stroke) {
    const { picture, whole, given } = this,
      { width, height } = this.size;
    const page = picture.getImageData(0, 0, width, height);
    let seen = page;
    if (given.length) {
      this.copy(picture, whole);
      for (const stroke of given) this.ink(whole, stroke);
      seen = whole.getImageData(0, 0, width, height);
    }
    const mask = flood(new Uint32Array(seen.data.buffer), width, height, x!, y!);
    blend(page.data, mask, color, alpha / 100);
    picture.putImageData(page, 0, 0);
  }
}

/** Lays a colour over the pixels in the mask. */
function blend(data: Uint8ClampedArray, mask: Uint8Array, color: string, alpha: number) {
  const channels = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  const pixels = new Uint32Array(data.buffer),
    mixed = new Uint8ClampedArray(4),
    result = new Uint32Array(mixed.buffer);
  // Neighbours are often the same, so the last mixture is used again.
  let last = -1;
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue;
    const pixel = pixels[i]!;
    if (pixel !== last) {
      last = pixel;
      const under = ((pixel >>> 24) / 255) * (1 - alpha),
        total = alpha + under;
      for (let c = 0; c < 3; c++) mixed[c] = (channels[c]! * alpha + ((pixel >>> (c * 8)) & 255) * under) / total;
      mixed[3] = total * 255;
    }
    pixels[i] = result[0]!;
  }
}
