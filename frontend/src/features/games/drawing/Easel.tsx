import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { useLatest } from '../../../shared/lib/useLatest';
import type { SharedRoom } from '../../room/useRoom';
import { Cursor } from './Cursor';
import { penStep, useKeys, useWheel, type Pointer } from './input';
import { Painter } from './painter';
import { corners } from './shape';
import { apply, costOf, isFull, MOST_POINTS, PAGE, shown, SQUIGGLE, toPage } from './strokes';
import type { Sketch, Stroke, StrokeMessage } from './strokes';
import { Tools, type Drawer, type Revision } from './Tools';

/** How often a line being drawn is passed on. */
const SEND_MS = 50;
/** Points closer together than this add nothing you can see, once the line is smooth. */
const CLOSEST = 8;
/** A line of more numbers than this was drawn by dragging, and wasn't just a shaky click. */
const CLICK = 8;
/** The same for a shape, by how far apart its corners are. */
const SHAKE = 16;
/** How much wider every notch of the mouse wheel makes the brush. */
const WHEEL = 4;

interface Props {
  shared: SharedRoom;
  state: Sketch & { turn: number };
  /** Whether we're the one drawing. */
  mine: boolean;
  paused: boolean;
  tools: Drawer;
  /** Only a black line, to start somebody off. */
  plain?: boolean;
  /** Somebody else's squiggle, to make something of. */
  given?: Stroke[];
}

/** The page being drawn on. Lines go to the server while they're still being drawn. */
export function Easel({ shared, state, mine, paused, tools, plain, given }: Props) {
  const { listen, play, connection } = shared;
  const { turn } = state;
  const canvas = useRef<HTMLCanvasElement>(null);
  const [painter] = useState(() => new Painter());
  const sketch = useRef<Sketch>({ strokes: [], undone: [] });
  const base = useLatest(given);
  /** The pointer that's drawing and the last point of its line, or null between lines. */
  const pen = useRef<(Pointer & { at: readonly [number, number] }) | null>(null);
  const waiting = useRef<number[]>([]);
  /** A shape being dragged out. Nobody else sees it before it's finished. */
  const draft = useRef<Stroke | null>(null);
  const [full, setFull] = useState(false);
  /** Whether there's no room for a fill, which takes far more than a line. */
  const [noFill, setNoFill] = useState(false);
  const [untouched, setUntouched] = useState(true);
  const [redoable, setRedoable] = useState(false);
  const [empty, setEmpty] = useState(true);
  /** Whether a line is being drawn, so that the page can say so. */
  const [inking, setInking] = useState(false);

  const show = useCallback(() => {
    const ctx = canvas.current?.getContext('2d');
    const { strokes, undone } = sketch.current;
    if (ctx) painter.draw(ctx, draft.current ? [...strokes, draft.current] : strokes, base.current);
    setUntouched(!strokes.length);
    setRedoable(undone.length > 0);
    setEmpty(!shown(strokes).length);
    setFull(isFull(strokes, 'line'));
    setNoFill(isFull(strokes, 'fill'));
  }, [base, painter]);

  // Whoever watches always takes the server's drawing. Whoever draws is ahead of it, so only for a new page
  // or a new connection, and then only once the server has answered: until that, `state` is from before it.
  const from = `${turn} ${connection}`,
    taken = useRef<{ from: string; turn: number; state: Props['state'] } | null>(null);
  useEffect(() => {
    const had = taken.current;
    if (mine && had && (had.from === from || (had.turn === turn && had.state === state))) {
      had.state = state;
      return;
    }
    taken.current = { from, turn, state };
    sketch.current = structuredClone({ strokes: state.strokes, undone: state.undone });
    pen.current = draft.current = null;
    setInking(false);
    waiting.current = [];
    show();
  }, [state, mine, from, turn, show]);

  useEffect(
    () =>
      listen((message) => {
        if (mine || message.turn !== turn) return;
        if (!['stroke', 'more', 'undo', 'redo', 'clear'].includes(message.type)) return;
        apply(sketch.current, message as unknown as StrokeMessage);
        show();
      }),
    [listen, mine, turn, show],
  );

  const change = useCallback(
    (message: StrokeMessage) => {
      apply(sketch.current, message);
      play({ ...message, turn });
      show();
    },
    [play, turn, show],
  );
  const flush = useCallback(() => {
    if (!waiting.current.length) return;
    play({ type: 'more', points: waiting.current, turn });
    waiting.current = [];
  }, [play, turn]);
  useEffect(() => {
    if (!mine) return;
    const timer = setInterval(flush, SEND_MS);
    return () => clearInterval(timer);
  }, [mine, flush]);

  const end = useCallback(() => {
    const shape = draft.current;
    pen.current = draft.current = null;
    setInking(false);
    flush();
    if (shape) change({ type: 'stroke', ...shape });
  }, [flush, change]);
  /** Forgets the shape being dragged out. */
  const drop = useCallback(() => {
    if (!draft.current) return;
    pen.current = draft.current = null;
    setInking(false);
    show();
  }, [show]);
  /** Stops where it was, when nobody knows where the pointer was let go. */
  const lose = () => (draft.current ? drop() : end());

  const active = mine && !paused,
    { clicks } = tools;
  /** Undoes, redoes or clears. A line still being drawn ends first, or the rest of it would join the one before. */
  const revise = (type: Revision) => {
    // Once we're done, the server takes no more, so this page mustn't change either.
    if (!active) return;
    end();
    const { strokes, undone } = sketch.current;
    if ((type === 'undo' ? strokes : type === 'redo' ? undone : shown(strokes)).length) change({ type });
  };

  useEffect(() => {
    if (active) return;
    drop();
    end();
  }, [active, drop, end]);
  useEffect(() => {
    if (!active) return;
    // A click anywhere else is for something else, so it ends the line too.
    const elsewhere = (e: globalThis.PointerEvent) => {
      if (e.target !== canvas.current && pen.current && penStep(e, pen.current, clicks)) end();
    };
    addEventListener('pointerdown', elsewhere, true);
    return () => removeEventListener('pointerdown', elsewhere, true);
  }, [active, clicks, end]);
  useKeys(
    active,
    (action) => {
      if (action === 'undo' || action === 'redo') revise(action);
      else tools.setTool(action);
    },
    drop,
    plain ? [] : undefined,
  );
  useWheel(canvas, active && !plain, (by) => tools.setWidth((width) => width + by * WHEEL));

  const at = (e: PointerEvent<HTMLCanvasElement> | globalThis.PointerEvent, box: DOMRect) =>
    toPage(e.clientX, e.clientY, box);
  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    const step = active && penStep(e, pen.current, clicks);
    if (!step) return;
    if (step === 'end') return end();
    if (step === 'restart') lose();
    const place = at(e, e.currentTarget.getBoundingClientRect());
    if (!plain && tools.tool === 'pick') return tools.pickUp(colorAt(e.currentTarget, place));
    const style = plain ? SQUIGGLE : tools.pen;
    const { tool, color, alpha } = style;
    if (isFull(sketch.current.strokes, tool)) return;
    if (tool === 'fill') {
      // A double click would only take up room.
      if (alpha === 100 && colorAt(e.currentTarget, place) === color) return;
      tools.noteUse();
      return change({ type: 'stroke', ...style, points: [...place] });
    }
    if (!plain && tool !== 'eraser') tools.noteUse();
    e.currentTarget.setPointerCapture(e.pointerId);
    pen.current = { at: place, pointerId: e.pointerId, pointerType: e.pointerType };
    setInking(true);
    if (tool === 'brush' || tool === 'eraser') return change({ type: 'stroke', ...style, points: [...place] });
    draft.current = { ...style, points: corners(tool, place, place) };
    show();
  };
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    const step = active && penStep(e, pen.current, clicks);
    if (!step || !pen.current) return;
    if (step === 'lost') return lose();
    const box = e.currentTarget.getBoundingClientRect();
    if (draft.current) {
      draft.current.points = corners(draft.current.tool, pen.current.at, at(e, box), e.shiftKey);
      return show();
    }
    // Fast movements arrive several at a time.
    const steps = e.nativeEvent.getCoalescedEvents?.() ?? [];
    let room = MOST_POINTS - costOf(shown(sketch.current.strokes));
    for (const one of steps.length ? steps : [e.nativeEvent]) {
      const next = at(one, box);
      if (Math.hypot(next[0] - pen.current.at[0], next[1] - pen.current.at[1]) < CLOSEST) continue;
      if (room-- < 1) break;
      pen.current.at = next;
      apply(sketch.current, { type: 'more', points: [...next] });
      waiting.current.push(...next);
    }
    show();
  };
  const up = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!penStep(e, pen.current, clicks)) return;
    if (e.type === 'pointercancel' && draft.current) return drop();
    // After a click the line goes on until the next one. A finger can't move without touching.
    const clicked = clicks && e.type === 'pointerup' && e.pointerType !== 'touch';
    const [x, y, x2, y2] = draft.current?.points ?? [];
    const dragged = draft.current
      ? Math.hypot(x2! - x!, y2! - y!) > SHAKE
      : sketch.current.strokes.at(-1)!.points.length > CLICK;
    if (!clicked || dragged) end();
  };

  return (
    <div className="easel" data-mine={mine || undefined} data-plain={plain || undefined}>
      <div className="easel-sheet">
        <canvas
          ref={canvas}
          {...PAGE}
          className="easel-page"
          data-active={active || undefined}
          data-inking={(inking && clicks) || undefined}
          role="img"
          aria-label={mine ? 'Your drawing' : 'The drawing so far'}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onContextMenu={mine ? (e) => e.preventDefault() : undefined}
        />
        {active && <Cursor page={canvas} {...(plain ? SQUIGGLE : { ...tools.pen, tool: tools.tool })} />}
      </div>
      {mine && (
        <Tools
          {...{ tools, plain, untouched, redoable, empty }}
          full={full ? 'all' : noFill && tools.tool === 'fill' ? 'fills' : null}
          onRevise={revise}
          locked={!active}
        />
      )}
    </div>
  );
}

/** The colour on the page at a place, as #rrggbb. */
function colorAt(canvas: HTMLCanvasElement, [x, y]: readonly [number, number]) {
  const [left, top] = [Math.min(x, PAGE.width - 1), Math.min(y, PAGE.height - 1)];
  const [r, g, b] = canvas.getContext('2d')!.getImageData(left, top, 1, 1).data;
  return `#${[r, g, b].map((n) => n!.toString(16).padStart(2, '0')).join('')}`;
}
