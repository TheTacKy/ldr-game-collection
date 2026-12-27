import { SLOT_COUNT } from './picks';

export interface Frame { id: string; name: string; colour: string; ink: string }
export const FRAMES: readonly Frame[] = [
  { id: 'white', name: 'White', colour: '#ffffff', ink: '#14160f' },
  { id: 'black', name: 'Black', colour: '#14160f', ink: '#ffffff' },
  { id: 'butter', name: 'Butter', colour: '#ffeaa0', ink: '#14160f' },
  { id: 'sky', name: 'Sky', colour: '#c4dff2', ink: '#14160f' },
  { id: 'blush', name: 'Blush', colour: '#f8cdc6', ink: '#14160f' },
];

/** Strip measurements in pixels. The on-screen strip uses the same proportions. */
export const STRIP = { photo: 840, gap: 36, margin: 60, footer: 150 } as const;

export function stripLayout() {
  const { photo, gap, margin, footer } = STRIP;
  const slots = Array.from({ length: SLOT_COUNT }, (_, i) => ({ x: margin, y: margin + i * (photo + gap), size: photo }));
  return { width: photo + margin * 2, height: margin + SLOT_COUNT * photo + (SLOT_COUNT - 1) * gap + footer, slots };
}

export function formatDate(date: Date) {
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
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

export async function composeStrip(photos: Blob[], frame: Frame, caption: string): Promise<Blob> {
  const layout = stripLayout();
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
  const font = '500 44px "Schibsted Grotesk Variable"';
  await document.fonts.load(font).catch(() => undefined);
  ctx.font = `${font}, sans-serif`;
  ctx.fillStyle = frame.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(caption, layout.width / 2, layout.height - STRIP.footer / 2);
  return toBlob(canvas);
}
