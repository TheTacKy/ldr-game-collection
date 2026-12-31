import { makeCanvas, toBlob } from '../../../../shared/lib/draw';
import { Painter } from '../../drawing/painter';
import type { Stroke } from '../../drawing/strokes';
import { applyFilter, type Filter } from './filters';
import type { Layout } from './layouts';
import type { StripChoice } from '../messages';

export interface Frame {
  id: string;
  name: string;
  colour: string;
  ink: string;
}
export const FRAMES: readonly Frame[] = [
  { id: 'white', name: 'White', colour: '#ffffff', ink: '#1c1e20' },
  { id: 'mist', name: 'Mist', colour: '#dde1e2', ink: '#1c1e20' },
  { id: 'stone', name: 'Stone', colour: '#c9c3ba', ink: '#1c1e20' },
  { id: 'slate', name: 'Slate', colour: '#5f6a72', ink: '#ffffff' },
  { id: 'charcoal', name: 'Charcoal', colour: '#1c1e20', ink: '#ffffff' },
];

/** Measurements in pixels. The on-screen strip uses the same proportions. */
export const STRIP = { gap: 36, margin: 60, footer: 150, caption: 44, lineHeight: 1.2 } as const;
const PHOTO_SIZE: Record<number, number> = { 1: 840, 2: 720, 3: 600 };

/** Up to two lines fit in the ordinary footer. */
const footerFor = (lines: number) =>
  lines ? STRIP.footer + Math.max(0, lines - 2) * STRIP.caption * STRIP.lineHeight : STRIP.margin;

/** `lines` is how much small print there is. Without any, the bottom is an ordinary margin. */
export function stripLayout({ across, down }: Layout, lines: number) {
  const { gap, margin } = STRIP,
    footer = Math.round(footerFor(lines));
  const photo = across * down === 1 ? 1080 : PHOTO_SIZE[across]!;
  const slots = Array.from({ length: across * down }, (_, i) => ({
    x: margin + (i % across) * (photo + gap),
    y: margin + Math.floor(i / across) * (photo + gap),
    size: photo,
  }));
  return {
    width: margin * 2 + across * photo + (across - 1) * gap,
    height: margin + down * photo + (down - 1) * gap + footer,
    footer,
    slots,
  };
}

/** The page over a strip to draw on. The server has the same sizes. */
export function pageOf(layout: Layout) {
  // Room for all the small print there can be, so that marks stay where they are when a line is added.
  const { width, height } = stripLayout(layout, 3);
  return { width: 1000, height: Math.ceil((1000 * height) / width) };
}

export function formatDate(date: Date) {
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
}

/** The small print under the photos: their own words, then the room's title and the date, if they're wanted. */
export function stripCaption(
  title: string | undefined,
  include: Pick<StripChoice, 'title' | 'date'>,
  line = '',
): string[] {
  return [line, include.title && title, include.date && formatDate(new Date())].filter((line) => !!line) as string[];
}

/** How big to write something that is `width` wide at the ordinary size. */
export const fitSize = (width: number, room: number) => Math.min(STRIP.caption, (STRIP.caption * room) / width);
const fontOf = (size: number) => `500 ${size}px "Schibsted Grotesk Variable", sans-serif`;
let ruler: CanvasRenderingContext2D | null = null;
/** How big to write a line so that it stays between the margins. */
export function sizeFor(line: string, stripWidth: number) {
  ruler ??= makeCanvas(1).getContext('2d')!;
  ruler.font = fontOf(STRIP.caption);
  return fitSize(ruler.measureText(line).width, stripWidth - STRIP.margin * 2);
}
/** Which way to write a line: the way of its first letter. */
export function directionOf(line: string): 'ltr' | 'rtl' {
  const letter = /\p{L}/u.exec(line)?.[0] ?? '';
  return /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}]/u.test(letter) ? 'rtl' : 'ltr';
}

export async function composeStrip(
  photos: Blob[],
  shape: Layout,
  frame: Frame,
  caption: string[],
  filter: Filter,
  /** What's drawn over it, one layer on top of the other. */
  doodles: readonly Stroke[][] = [],
): Promise<Blob> {
  const layout = stripLayout(shape, caption.length),
    canvas = makeCanvas(layout.width, layout.height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available');
  ctx.fillStyle = frame.colour;
  ctx.fillRect(0, 0, layout.width, layout.height);
  const images = await Promise.all(photos.map((p) => createImageBitmap(p)));
  layout.slots.forEach((slot, i) => {
    const image = images[i];
    if (image) {
      ctx.drawImage(image, slot.x, slot.y, slot.size, slot.size);
      image.close();
      if (filter === 'none') return;
      const photo = ctx.getImageData(slot.x, slot.y, slot.size, slot.size);
      applyFilter(photo.data, filter);
      ctx.putImageData(photo, slot.x, slot.y);
    }
  });
  await document.fonts.load(fontOf(STRIP.caption)).catch(() => undefined);
  ctx.fillStyle = frame.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const middle = layout.height - layout.footer / 2;
  caption.forEach((line, i) => {
    const y = middle + (i - (caption.length - 1) / 2) * STRIP.caption * STRIP.lineHeight;
    ctx.font = fontOf(sizeFor(line, layout.width));
    ctx.direction = directionOf(line);
    ctx.fillText(line, layout.width / 2, y, layout.width - STRIP.margin * 2);
  });
  if (doodles.length) {
    const page = pageOf(shape),
      scale = layout.width / page.width,
      painter = new Painter(page, null, scale);
    ctx.scale(scale, scale);
    for (const strokes of doodles) painter.draw(ctx, strokes);
    painter.letGo();
  }
  return toBlob(canvas);
}
