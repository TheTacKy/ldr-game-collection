import type { Layout } from './layouts';

export interface Frame { id: string; name: string; colour: string; ink: string }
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

export function stripLayout({ across, down }: Layout) {
  const { gap, margin, footer } = STRIP;
  const photo = across * down === 1 ? 1080 : PHOTO_SIZE[across]!;
  const slots = Array.from({ length: across * down }, (_, i) => ({
    x: margin + (i % across) * (photo + gap), y: margin + Math.floor(i / across) * (photo + gap), size: photo,
  }));
  return {
    width: margin * 2 + across * photo + (across - 1) * gap,
    height: margin + down * photo + (down - 1) * gap + footer,
    slots,
  };
}

export function formatDate(date: Date) {
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
}

/** The small print under the photos: the room's title, if there is one, and the date. */
export function stripCaption(title?: string): string[] {
  const date = formatDate(new Date());
  return title ? [title, date] : [date];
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

export async function composeStrip(photos: Blob[], shape: Layout, frame: Frame, caption: string[]): Promise<Blob> {
  const layout = stripLayout(shape);
  const canvas = document.createElement('canvas');
  canvas.width = layout.width;
  canvas.height = layout.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available');
  ctx.fillStyle = frame.colour;
  ctx.fillRect(0, 0, layout.width, layout.height);
  const images = await Promise.all(photos.map((p) => createImageBitmap(p)));
  layout.slots.forEach((slot, i) => {
    const image = images[i];
    if (image) { ctx.drawImage(image, slot.x, slot.y, slot.size, slot.size); image.close(); }
  });
  const font = `500 ${STRIP.caption}px "Schibsted Grotesk Variable"`;
  await document.fonts.load(font).catch(() => undefined);
  ctx.font = `${font}, sans-serif`;
  ctx.fillStyle = frame.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const middle = layout.height - STRIP.footer / 2;
  caption.forEach((line, i) => {
    const y = middle + (i - (caption.length - 1) / 2) * STRIP.caption * STRIP.lineHeight;
    ctx.fillText(line, layout.width / 2, y, layout.width - STRIP.margin * 2);
  });
  return toBlob(canvas);
}
