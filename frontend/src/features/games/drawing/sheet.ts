import { makeCanvas, toBlob } from '../../../shared/lib/draw';
import { paintGently } from './gently';
import { Painter } from './painter';
import { PAGE, type Stroke } from './strokes';

export interface Drawing {
  /** What it was meant to be, where there was a prompt. */
  prompt: string | null;
  by: string;
  strokes: Stroke[];
  /** The squiggle it was made from. */
  from?: { by: string; strokes: Stroke[] };
  got?: boolean;
}
const FONT = "'Schibsted Grotesk Variable', sans-serif";
const WIDEST = 5000;
const INK = '#1c1e20';
const SOFT_INK = '#575d61';

/** About as many across as down, with smaller drawings the more there are. */
export function layoutOf(count: number) {
  const columns = Math.ceil(Math.sqrt(count)),
    rows = Math.ceil(count / columns),
    cell = Math.min(800, Math.floor(WIDEST / columns)),
    picture = cell * 0.92,
    gap = cell - picture,
    row = Math.round((picture * PAGE.height) / PAGE.width + cell * 0.18),
    head = 170;
  const width = Math.round(Math.max(cell * columns + gap, 800)),
    height = head + row * rows + Math.round(gap);
  return { columns, rows, cell, picture, gap, row, head, width, height };
}

/** The two lines under a drawing. */
export const captionOf = ({ prompt, by, from }: Drawing, nameOf: (id: string) => string) =>
  from ? [`Finished by ${nameOf(by)}`, `from ${nameOf(from.by)}’s squiggle`] : [prompt ?? '', `by ${nameOf(by)}`];

export const worthKeeping = (drawings: readonly Drawing[]) =>
  drawings.filter((d) => d.strokes.length || d.from?.strokes.length);

/** What the download button says, and why it may hold another number than the page shows. Null with none to keep. */
export function downloadWords(drawings: readonly Drawing[], fresh: number) {
  const kept = worthKeeping(drawings).length;
  if (!kept) return null;
  const from = drawings.length - fresh;
  const earlier = worthKeeping(drawings.slice(0, from)).length,
    blank = fresh - worthKeeping(drawings.slice(from)).length;
  const notes = [
    earlier === kept && (kept === 1 ? 'It’s from an earlier game.' : 'They’re from earlier games.'),
    earlier > 0 && earlier < kept && `Includes ${earlier} from earlier games.`,
    blank > 0 && 'Blank pages are left out.',
  ];
  return {
    button: kept === 1 ? 'Download the drawing' : `Download all ${kept} drawings`,
    note: notes.filter(Boolean).join(' '),
  };
}

/** All the drawings on one picture, made on this device. `signal` stops one that's no longer wanted. */
export async function composeSheet(
  drawings: readonly Drawing[],
  names: Record<string, string>,
  signal?: AbortSignal,
): Promise<Blob> {
  const { columns, cell, picture, gap, row, head, width, height } = layoutOf(drawings.length);
  const canvas = makeCanvas(width, height),
    ctx = canvas.getContext('2d')!;
  await document.fonts.ready;
  ctx.fillStyle = '#f4f5f5';
  ctx.fillRect(0, 0, width, height);
  const write = (text: string, x: number, y: number, size: number, most: number, bold = false) => {
    ctx.fillStyle = bold ? INK : SOFT_INK;
    ctx.font = `${bold ? 700 : 500} ${size}px ${FONT}`;
    ctx.fillText(text, x, y, most);
  };
  const date = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
  write(`Drawn by ${Object.values(names).join(' and ')}`, gap, 80, 48, width - gap * 2, true);
  write(date, gap, 130, 30, width - gap * 2);
  const painter = new Painter();
  ctx.imageSmoothingQuality = 'high';
  for (const [i, drawing] of drawings.entries()) {
    const x = gap + (i % columns) * cell,
      y = head + Math.floor(i / columns) * row,
      scale = picture / PAGE.width,
      tall = PAGE.height * scale;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, picture, tall);
    ctx.clip();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    await paintGently(painter, ctx, drawing.strokes, drawing.from?.strokes, signal);
    signal?.throwIfAborted();
    ctx.restore();
    const [title, by] = captionOf(drawing, (id) => names[id] ?? '');
    write(title!, x, y + tall + cell * 0.06, cell * 0.045, picture, true);
    write(by!, x, y + tall + cell * 0.11, cell * 0.036, picture);
  }
  return toBlob(canvas);
}
