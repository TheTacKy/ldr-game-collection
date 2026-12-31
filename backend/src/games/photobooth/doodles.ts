import { isMark, Page, type Sketch, type StrokeMessage } from '../drawing/page.js';

/** The strip's measurements, in the pixels the website makes it with. */
const MARGIN = 60;
const GAP = 36;
/** Below the photos, with three lines of small print. With fewer, the end of the page isn't on the strip. */
const FOOTER = 203;
const SINGLE = 1080;
const PHOTO: Record<number, number> = { 1: 840, 2: 720, 3: 600 };
const WIDTH = 1000;

/** The page over a strip: always as wide, and as tall as the layout makes it. */
export function pageFor(layout: string) {
  const [across, down] = layout.split('x').map(Number) as [number, number];
  const photo = across * down === 1 ? SINGLE : PHOTO[across]!;
  const width = 2 * MARGIN + across * photo + (across - 1) * GAP,
    height = MARGIN + down * photo + (down - 1) * GAP + FOOTER;
  return { width: WIDTH, height: Math.ceil((WIDTH * height) / width) };
}

/** What they draw over the strip, each on a page of their own. */
export class Doodles {
  private pages = new Map<string, Page>();
  /** The layout of the strip that's drawn on. */
  sheet = '';

  /** Empty pages for these people, for a strip of another shape or with new photos. */
  start(people: readonly string[], layout: string) {
    this.sheet = layout;
    this.pages = new Map(people.map((id) => [id, new Page(false, pageFor(layout))]));
  }
  /** The same marks fit on other photos, but not on another layout. Returns whether they had to go. */
  move(layout: string) {
    if (layout === this.sheet) return false;
    this.start([...this.pages.keys()], layout);
    return true;
  }
  /** Returns what to pass on. */
  take(from: string, message: Record<string, unknown>): StrokeMessage | null {
    const { type, tool, layout } = message;
    if (!isMark(type) || layout !== this.sheet) return null;
    if (type === 'stroke' && tool !== 'brush' && tool !== 'eraser') return null;
    return this.pages.get(from)?.take(message) ?? null;
  }
  get all(): Record<string, Sketch> {
    return Object.fromEntries([...this.pages].map(([id, { strokes, undone }]) => [id, { strokes, undone }]));
  }
}
