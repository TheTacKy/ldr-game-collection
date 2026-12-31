import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { useLatest } from '../../../shared/lib/useLatest';
import type { SharedRoom } from '../../room/useRoom';
import { Painter } from './painter';
import { apply, costOf, isFull, MOST_POINTS, PAGE, shown, SQUIGGLE, toPage } from './strokes';
import type { Sketch, Stroke, StrokeMessage } from './strokes';
import { Tools, type Drawer } from './Tools';

/** How often a line being drawn is passed on. */
const SEND_MS = 50;
/** Points closer together than this add nothing you can see, once the line is smooth. */
const CLOSEST = 8;
/** A line of more numbers than this was drawn by dragging, and wasn't just a shaky click. */
const CLICK = 8;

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
  /** The last point of the line under the pointer, or null between lines. */
  const pen = useRef<readonly [number, number] | null>(null);
  const waiting = useRef<number[]>([]);
  const [full, setFull] = useState(false);
  const [untouched, setUntouched] = useState(true);
  const [empty, setEmpty] = useState(true);
  /** Whether a line is being drawn, so that the page can say so. */
  const [inking, setInking] = useState(false);

  const show = useCallback(() => {
    const ctx = canvas.current?.getContext('2d');
    const { strokes } = sketch.current;
    if (ctx) painter.draw(ctx, strokes, base.current);
    setUntouched(!strokes.length);
    setEmpty(!shown(strokes).length);
    setFull(isFull(strokes));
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
    pen.current = null;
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

  const change = (message: StrokeMessage) => {
    apply(sketch.current, message);
    play({ ...message, turn });
    show();
  };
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
    pen.current = null;
    setInking(false);
    flush();
  }, [flush]);

  /** Undoes or clears. A line still being drawn ends first, or the rest of it would join the one before. */
  const takeBack = (type: 'undo' | 'clear') => {
    end();
    const { strokes } = sketch.current;
    if (type === 'undo' ? strokes.length : shown(strokes).length) change({ type });
  };

  const active = mine && !paused;
  useEffect(() => {
    if (!active) end();
  }, [active, end]);
  const undo = useLatest(() => takeBack('undo'));
  useEffect(() => {
    if (!active) return;
    const press = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'z') return;
      e.preventDefault();
      undo.current();
    };
    // A click anywhere else is for something else, so it ends the line too.
    const elsewhere = (e: globalThis.PointerEvent) => {
      if (pen.current && e.target !== canvas.current) end();
    };
    addEventListener('keydown', press);
    addEventListener('pointerdown', elsewhere, true);
    return () => {
      removeEventListener('keydown', press);
      removeEventListener('pointerdown', elsewhere, true);
    };
  }, [active, end, undo]);

  const at = (e: PointerEvent<HTMLCanvasElement> | globalThis.PointerEvent, box: DOMRect) =>
    toPage(e.clientX, e.clientY, box);
  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!active || e.button !== 0) return;
    if (pen.current) return tools.clicks ? end() : undefined;
    if (isFull(sketch.current.strokes)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pen.current = at(e, e.currentTarget.getBoundingClientRect());
    setInking(true);
    change({ type: 'stroke', ...(plain ? SQUIGGLE : tools.pen), points: [...pen.current] });
  };
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!active || !pen.current) return;
    const box = e.currentTarget.getBoundingClientRect();
    // Fast movements arrive several at a time.
    const steps = e.nativeEvent.getCoalescedEvents?.() ?? [];
    let room = MOST_POINTS - costOf(shown(sketch.current.strokes));
    for (const step of steps.length ? steps : [e.nativeEvent]) {
      const next = at(step, box);
      if (Math.hypot(next[0] - pen.current[0], next[1] - pen.current[1]) < CLOSEST) continue;
      if (room-- < 1) break;
      pen.current = next;
      apply(sketch.current, { type: 'more', points: [...next] });
      waiting.current.push(...next);
    }
    show();
  };
  const up = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!pen.current) return;
    // After a click the line goes on until the next one. A finger can't move without touching.
    const clicked = tools.clicks && e.type === 'pointerup' && e.pointerType !== 'touch';
    if (!clicked || sketch.current.strokes.at(-1)!.points.length > CLICK) end();
  };

  return (
    <div className="easel" data-mine={mine || undefined}>
      <canvas
        ref={canvas}
        {...PAGE}
        className="easel-page"
        data-active={active || undefined}
        data-inking={(inking && tools.clicks) || undefined}
        role="img"
        aria-label={mine ? 'Your drawing' : 'The drawing so far'}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      />
      {mine && <Tools {...{ tools, plain, untouched, empty, full }} onTakeBack={takeBack} />}
    </div>
  );
}
