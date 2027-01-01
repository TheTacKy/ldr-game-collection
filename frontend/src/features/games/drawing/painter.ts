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
  /** Pictures to go back to: some of this page, and of the page before it was cleared. */
  private kept: { done: Stroke[]; picture: CanvasRenderingContext2D }[] = [];
  /** Everything: the picture, the stroke still being drawn, and the squiggle. */
  private whole: CanvasRenderingContext2D;
  private given: Stroke[] = [];
  /** How large its pages are. Everything else is in the page's own units. */
  private pixels: { width: number; height: number };

  /**
   * Without `paper` the page is see-through, and what's drawn goes over whatever is there already. `scale` is how many
   * pixels it has for each unit, for a context that is scaled as much.
   */
  constructor(
    size: { width: number; height: number } = PAGE,
    private paper: string | null = '#ffffff',
    private scale = 1,
  ) {
    this.pixels = { width: Math.ceil(size.width * scale), height: Math.ceil(size.height * scale) };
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
      this.goBack(all);
    } else if (!startsWith(all, this.done) || this.newest(all)) {
      // Undoing a clear brings all of that page back at once, so its pictures stay.
      const cleared = strokes.slice(0, Math.max(0, strokes.length - all.length - 1));
      if (cleared.length && startsWith(cleared, this.done) && !this.newest(cleared, this.done.length)) this.keep();
      this.kept = this.kept.filter(({ done }) => startsWith(all, done) || startsWith(cleared, done));
      this.goBack(all);
    }
    // The last stroke may still change, unless it's a fill.
    const finished = last && last.tool !== 'fill' ? all.length - 1 : all.length;
    while (this.done.length < finished) this.finish(all[this.done.length]!);

    this.copy(picture, whole);
    if (last && this.done.length < all.length) this.ink(whole, last);
    for (const stroke of this.given) this.ink(whole, stroke);
    const { width, height } = this.pixels;
    ctx.drawImage(whole.canvas, 0, 0, width / this.scale, height / this.scale);
  }
  /** Gives its memory back at once, instead of when the browser gets round to it. It can't draw after this. */
  letGo() {
    for (const { canvas } of [this.picture, this.whole, ...this.kept.map((k) => k.picture)])
      Object.assign(canvas, { width: 0, height: 0 });
    this.kept = [];
  }

  private newPage() {
    const { width, height } = this.pixels;
    return makeCanvas(width, height).getContext('2d', { willReadFrequently: true })!;
  }
  /** Replaces a page with another one, or with an empty one. */
  private copy(from: CanvasRenderingContext2D | null, to: CanvasRenderingContext2D) {
    const { width, height } = this.pixels;
    to.clearRect(0, 0, width, height);
    if (from) to.drawImage(from.canvas, 0, 0);
    else if (this.paper !== null) {
      to.fillStyle = this.paper;
      to.fillRect(0, 0, width, height);
    }
  }
  /** The kept picture that goes furthest with these strokes, if that's at least so far. By default, further than ours. */
  private newest(strokes: readonly Stroke[], least = this.done.length + 1) {
    return this.kept.findLast(({ done }) => done.length >= least && startsWith(strokes, done));
  }
  private keep() {
    const picture = this.newPage();
    this.copy(this.picture, picture);
    this.kept.push({ done: [...this.done], picture });
  }
  /** To the last picture kept of these strokes, or to the start. */
  private goBack(strokes: readonly Stroke[]) {
    const last = this.newest(strokes, 0);
    this.copy(last?.picture ?? null, this.picture);
    this.done = [...(last?.done ?? [])];
  }

  private finish(stroke: Stroke) {
    if (stroke.tool === 'fill') this.fill(stroke);
    else this.ink(this.picture, stroke);
    this.done.push(copyOf(stroke));
    if (stroke.tool === 'fill' && this.done.filter((s) => s.tool === 'fill').length % KEEP_EVERY === 0) this.keep();
  }

  private ink(ctx: CanvasRenderingContext2D, { tool, color, width, alpha, points }: Stroke) {
    const erases = tool === 'eraser',
      [x, y, x2, y2] = points as [number, number, number, number];
    ctx.save();
    if (this.scale !== 1) ctx.scale(this.scale, this.scale);
    if (erases && this.paper === null) ctx.globalCompositeOperation = 'destination-out';
    ctx.globalAlpha = erases ? 1 : alpha / 100;
    ctx.fillStyle = ctx.strokeStyle = erases ? (this.paper ?? '#000000') : color;
    ctx.lineWidth = width;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath();
    // Browsers skip lines without length, so a click has to be drawn as a dot.
    const isDot = points.every((n, i) => n === points[i % 2]);
    // Nor do they fill a shape without a width or a height, so that's drawn as a line.
    const shape = x === x2 || y === y2 ? 'line' : tool;
    if (isDot) ctx.arc(x, y, width / 2, 0, ROUND);
    else if (shape === 'box' || shape === 'solidBox') ctx.rect(x, y, x2 - x, y2 - y);
    else if (shape === 'oval' || shape === 'solidOval')
      ctx.ellipse((x + x2) / 2, (y + y2) / 2, Math.abs(x2 - x) / 2, Math.abs(y2 - y) / 2, 0, 0, ROUND);
    else trace(ctx, points);
    // All at once, so that a see-through line isn't darker where it crosses itself.
    if (isDot || shape === 'solidBox' || shape === 'solidOval') ctx.fill();
    else ctx.stroke();
    ctx.restore();
  }

  private fill({ color, alpha, points }: Stroke) {
    const { picture, whole, given } = this,
      { width, height } = this.pixels,
      [x, y] = points.map((n) => Math.floor(n * this.scale));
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
