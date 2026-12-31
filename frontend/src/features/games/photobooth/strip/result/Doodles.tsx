import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from 'react';
import { Cursor } from '../../../drawing/Cursor';
import { penStep, useKeys, useWheel, type Pointer } from '../../../drawing/input';
import { Painter } from '../../../drawing/painter';
import { isFull, shown, toPage } from '../../../drawing/strokes';
import { Tools, type Drawer, type ToolChoice } from '../../../drawing/Tools';
import type { Layout } from '../layouts';
import { pageOf } from '../stripPicture';
import type { DoodleBook } from './doodleBook';

const ONLY: readonly ToolChoice[] = ['brush', 'eraser'];
/** How often a line being drawn is passed on. */
const SEND_MS = 50;
/** A line of more numbers than this was drawn by dragging, and wasn't just a shaky click. */
const CLICK = 8;
/** How much wider every notch of the mouse wheel makes the brush. */
const WHEEL = 4;

interface LayerProps {
  book: DoodleBook;
  who: string;
  layout: Layout;
  /** How much of the page is on the strip, from the top. */
  height: number;
}
/** One person's marks. Only redrawn when those change, and once a frame at most. */
function Layer({ book, who, layout, height }: LayerProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let frame = 0,
      painter: Painter | null = null;
    const draw = () => {
      frame = 0;
      const ctx = ref.current?.getContext('2d'),
        strokes = book.strokesOf(who);
      if (!ctx) return;
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      // Its pages take a lot of memory, so only once there's something to draw.
      if (strokes.length) (painter ??= new Painter(pageOf(layout), null)).draw(ctx, strokes);
    };
    const stop = book.subscribe((changed) => {
      if (changed === null || changed === who) frame ||= requestAnimationFrame(draw);
    });
    draw();
    return () => {
      stop();
      cancelAnimationFrame(frame);
    };
  }, [book, who, layout, height]);
  return <canvas ref={ref} width={pageOf(layout).width} height={height} />;
}

interface Props {
  book: DoodleBook;
  layout: Layout;
  /** The strip's width divided by its height. */
  ratio: number;
  /** Whether we're drawing now. */
  active: boolean;
  tools: Drawer;
}

/** What both drew, over the strip. While `active`, this is also where we draw. */
export function Doodles({ book, layout, ratio, active, tools }: Props) {
  const sheet = useSyncExternalStore(book.subscribe, () => book.sheet);
  const people = useSyncExternalStore(book.subscribe, () => book.people.join());
  const page = useRef<HTMLCanvasElement>(null);
  const held = useRef<Pointer | null>(null);
  const [inking, setInking] = useState(false);
  const { clicks } = tools;
  const { width } = pageOf(layout),
    height = Math.round(width / ratio);

  const end = () => {
    held.current = null;
    setInking(false);
    book.end();
  };
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => book.flush(), SEND_MS);
    return () => {
      clearInterval(timer);
      held.current = null;
      setInking(false);
      book.end();
    };
  }, [active, book]);
  useEffect(() => {
    if (!active) return;
    // A click anywhere else is for something else, so it ends the line too.
    const elsewhere = (e: globalThis.PointerEvent) => {
      if (e.target === page.current || !held.current || !penStep(e, held.current, clicks)) return;
      held.current = null;
      setInking(false);
      book.end();
    };
    addEventListener('pointerdown', elsewhere, true);
    return () => removeEventListener('pointerdown', elsewhere, true);
  }, [active, clicks, book]);
  useKeys(
    active,
    (action) => {
      if (action === 'undo' || action === 'redo') book.revise(action);
      else tools.setTool(action);
    },
    () => undefined,
    ONLY,
  );
  useWheel(page, active, (by) => tools.setWidth((size) => size + by * WHEEL));

  const at = (e: Pick<globalThis.PointerEvent, 'clientX' | 'clientY'>, box: DOMRect) =>
    toPage(e.clientX, e.clientY, box, { width, height });
  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    const step = penStep(e, held.current, clicks);
    if (!step) return;
    if (step === 'end') return end();
    if (step === 'restart') end();
    if (!book.begin(tools.pen, at(e, e.currentTarget.getBoundingClientRect()))) return;
    if (tools.tool !== 'eraser') tools.noteUse();
    e.currentTarget.setPointerCapture(e.pointerId);
    held.current = { pointerId: e.pointerId, pointerType: e.pointerType };
    setInking(true);
  };
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    const step = penStep(e, held.current, clicks);
    if (!step) return;
    if (step === 'lost') return end();
    const box = e.currentTarget.getBoundingClientRect();
    // Fast movements arrive several at a time.
    const steps = e.nativeEvent.getCoalescedEvents?.() ?? [];
    book.draw((steps.length ? steps : [e.nativeEvent]).map((one) => at(one, box)));
  };
  const up = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!penStep(e, held.current, clicks)) return;
    // After a click the line goes on until the next one. A finger can't move without touching.
    const clicked = clicks && e.type === 'pointerup' && e.pointerType !== 'touch';
    const dragged = (book.mine.strokes.at(-1)?.points.length ?? 0) > CLICK;
    if (!clicked || dragged) end();
  };

  if (sheet !== layout.id) return null;
  return (
    <div className="doodles" aria-hidden={!active || undefined}>
      {people.split(',').map((who) => (
        <Layer key={who} {...{ book, who, layout, height }} />
      ))}
      {active && (
        <>
          <canvas
            ref={page}
            width={1}
            height={1}
            className="doodles-page"
            data-inking={(inking && clicks) || undefined}
            role="img"
            aria-label="Your strip, to draw on"
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            onContextMenu={(e) => e.preventDefault()}
          />
          <Cursor page={page} {...tools.pen} tool={tools.tool} />
        </>
      )}
    </div>
  );
}

/** The brush, the eraser and their colours, for our own marks only. */
export function DoodleTools({ book, tools }: { book: DoodleBook; tools: Drawer }) {
  const see = <T extends boolean>(look: () => T) => useSyncExternalStore(book.subscribe, look);
  const untouched = see(() => !book.mine.strokes.length),
    redoable = see(() => book.mine.undone.length > 0),
    empty = see(() => !shown(book.mine.strokes).length),
    full = see(() => isFull(book.mine.strokes));
  return (
    <div className="doodle-tools">
      <Tools
        {...{ tools, untouched, redoable, empty }}
        only={ONLY}
        full={full ? 'all' : null}
        onRevise={(type) => book.revise(type)}
      />
    </div>
  );
}
