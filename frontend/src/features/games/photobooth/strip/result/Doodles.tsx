import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent, type RefObject } from 'react';
import { Cursor } from '../../../drawing/Cursor';
import { penStep, useKeys, useWheel, type Pointer } from '../../../drawing/input';
import { isFull, shown, toPage } from '../../../drawing/strokes';
import { Tools, type Drawer, type ToolChoice } from '../../../drawing/Tools';
import type { Layout } from '../layouts';
import { pageOf } from '../stripPicture';
import type { DoodleBook } from './doodleBook';
import { Layer } from './Layer';

const ONLY: readonly ToolChoice[] = ['brush', 'eraser'];
/** How often a line being drawn is passed on. */
const SEND_MS = 50;
/** A line of more numbers than this was drawn by dragging, and wasn't just a shaky click. */
const CLICK = 8;
/** How much wider every notch of the mouse wheel makes the brush. */
const WHEEL = 4;

interface Props {
  book: DoodleBook;
  layout: Layout;
  /** The strip's width divided by its height. */
  ratio: number;
  /** Whether we're drawing now. */
  active: boolean;
  tools: Drawer;
  /** What the strip is seen through, if not all of it is in sight. */
  frame: RefObject<HTMLElement | null>;
}

/** What both drew, over the strip. While `active`, this is also where we draw. */
export function Doodles({ book, layout, ratio, active, tools, frame }: Props) {
  const sheet = useSyncExternalStore(book.subscribe, () => book.sheet);
  const people = useSyncExternalStore(book.subscribe, () => book.people.join());
  const page = useRef<HTMLCanvasElement>(null);
  const held = useRef<Pointer | null>(null);
  const [inking, setInking] = useState(false);
  const { clicks } = tools;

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
  useWheel(page, active, (by) => tools.setWidth((now) => now + by * WHEEL));

  const { width } = pageOf(layout),
    size = { width, height: Math.round(width / ratio) };
  /** Where a pointer is on the page. Outside the part in sight, it's at its edge. */
  const at = ({ clientX: x, clientY: y }: Pick<globalThis.PointerEvent, 'clientX' | 'clientY'>, box: DOMRect) => {
    const { left, right, top, bottom } = frame.current!.getBoundingClientRect();
    return toPage(Math.max(left, Math.min(right, x)), Math.max(top, Math.min(bottom, y)), box, size);
  };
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
        <Layer key={who} {...{ book, who, layout, ratio }} />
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
          <Cursor page={page} frame={frame} {...tools.pen} tool={tools.tool} />
        </>
      )}
    </div>
  );
}

/** Both layers over the small picture of the whole strip. */
export function SmallDoodles({ book, layout, ratio }: Pick<Props, 'book' | 'layout' | 'ratio'>) {
  const people = useSyncExternalStore(book.subscribe, () => book.people.join());
  return people.split(',').map((who) => <Layer key={who} {...{ book, who, layout, ratio }} />);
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
