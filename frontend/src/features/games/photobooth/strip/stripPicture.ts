import { makeCanvas, toBlob } from '../../../../shared/lib/draw';
import type { Layout } from './layouts';
import type { StripChoice } from '../../../room/room';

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

/** `lines` is how much small print there is. Without any, the bottom is an ordinary margin. */
export function stripLayout({ across, down }: Layout, lines: number) {
  const { gap, margin } = STRIP,
    footer = lines ? STRIP.footer : margin;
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

export function formatDate(date: Date) {
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
}

/** The small print under the photos: the room's title and the date, if they're wanted. */
export function stripCaption(title: string | undefined, include: Pick<StripChoice, 'title' | 'date'>): string[] {
  return [include.title && title, include.date && formatDate(new Date())].filter((line) => !!line) as string[];
}

export async function composeStrip(photos: Blob[], shape: Layout, frame: Frame, caption: string[]): Promise<Blob> {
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
    }
  });
  const font = `500 ${STRIP.caption}px "Schibsted Grotesk Variable"`;
  await document.fonts.load(font).catch(() => undefined);
  ctx.font = `${font}, sans-serif`;
  ctx.fillStyle = frame.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const middle = layout.height - layout.footer / 2;
  caption.forEach((line, i) => {
    const y = middle + (i - (caption.length - 1) / 2) * STRIP.caption * STRIP.lineHeight;
    ctx.fillText(line, layout.width / 2, y, layout.width - STRIP.margin * 2);
  });
  return toBlob(canvas);
}
