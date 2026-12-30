import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import type { SharedRoom } from '../../room/useRoom';
import type { TurnsState } from '../turns/TurnsGame';
import { apply, COLORS, countPoints, MOST_POINTS, PAGE, paint, toPage, WIDTHS } from './strokes';
import type { Stroke, StrokeMessage } from './strokes';

/** How often a line being drawn is passed on. */
const SEND_MS = 50;
/** Points closer together than this add nothing you can see. */
const CLOSEST = 5;

export interface DrawingState extends TurnsState {
  strokes: Stroke[];
  /** One for each prompt, once the game is over. */
  drawings?: Stroke[][];
}
interface Props {
  shared: SharedRoom;
  state: DrawingState;
  /** Whether we're the one drawing. */
  mine: boolean;
  paused: boolean;
}

/** The page being drawn on. Lines go to the other person while they're still being drawn. */
export function Easel({ shared, state, mine, paused }: Props) {
  const { listen, play, connection } = shared;
  const { turn } = state;
  const canvas = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]);
  /** The last point of the line under the pointer, or null between lines. */
  const pen = useRef<readonly [number, number] | null>(null);
  const waiting = useRef<number[]>([]);
  const [color, setColor] = useState(0);
  const [width, setWidth] = useState(0);
  const [full, setFull] = useState(false);
  const [empty, setEmpty] = useState(true);

  const show = useCallback(() => {
    const ctx = canvas.current?.getContext('2d');
    if (ctx) paint(ctx, strokes.current);
    setEmpty(!strokes.current.length);
    setFull(countPoints(strokes.current) >= MOST_POINTS);
  }, []);

  // Whoever watches always takes the server's drawing. Whoever draws is ahead of it, so only for a new page
  // or a new connection, and then only once the server has answered: until that, `state` is from before it.
  const from = `${turn} ${connection}`,
    taken = useRef<{ from: string; turn: number; state: DrawingState } | null>(null);
  useEffect(() => {
    const had = taken.current;
    if (mine && had && (had.from === from || (had.turn === turn && had.state === state))) {
      had.state = state;
      return;
    }
    taken.current = { from, turn, state };
    strokes.current = structuredClone(state.strokes);
    pen.current = null;
    waiting.current = [];
    show();
  }, [state, mine, from, turn, show]);

  useEffect(
    () =>
      listen((message) => {
        if (mine || message.turn !== turn) return;
        if (!['stroke', 'more', 'undo', 'clear'].includes(message.type)) return;
        apply(strokes.current, message as unknown as StrokeMessage);
        show();
      }),
    [listen, mine, turn, show],
  );

  const change = (message: StrokeMessage) => {
    apply(strokes.current, message);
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

  /** Undoes or clears. A line still being drawn ends first, or the rest of it would join the one before. */
  const takeBack = (type: 'undo' | 'clear') => {
    pen.current = null;
    flush();
    change({ type });
  };

  const active = mine && !paused;
  const at = (e: PointerEvent<HTMLCanvasElement> | globalThis.PointerEvent, box: DOMRect) =>
    toPage(e.clientX, e.clientY, box);
  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!active || e.button !== 0 || pen.current || countPoints(strokes.current) >= MOST_POINTS) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pen.current = at(e, e.currentTarget.getBoundingClientRect());
    change({ type: 'stroke', color, width, points: [...pen.current] });
  };
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!active || !pen.current) return;
    const box = e.currentTarget.getBoundingClientRect();
    // Fast movements arrive several at a time.
    const steps = e.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const step of steps.length ? steps : [e.nativeEvent]) {
      const next = at(step, box);
      if (Math.hypot(next[0] - pen.current[0], next[1] - pen.current[1]) < CLOSEST) continue;
      if (countPoints(strokes.current) >= MOST_POINTS) break;
      pen.current = next;
      apply(strokes.current, { type: 'more', points: [...next] });
      waiting.current.push(...next);
    }
    show();
  };
  const up = () => {
    pen.current = null;
    flush();
  };

  return (
    <div className="easel">
      <canvas
        ref={canvas}
        {...PAGE}
        className="easel-page"
        data-active={active || undefined}
        role="img"
        aria-label={mine ? 'Your drawing' : 'The drawing so far'}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      />
      {mine && (
        <div className="easel-tools">
          <fieldset className="options">
            <legend className="sr-only">Colour</legend>
            {COLORS.map(({ name, value }, i) => (
              <label key={name} className="choice" title={name}>
                <input type="radio" name="color" aria-label={name} checked={color === i} onChange={() => setColor(i)} />
                <span className="swatch" style={{ background: value }} />
              </label>
            ))}
          </fieldset>
          <fieldset className="options">
            <legend className="sr-only">Line</legend>
            {WIDTHS.map(({ name, value }, i) => (
              <label key={name} className="choice" title={name}>
                <input type="radio" name="width" aria-label={name} checked={width === i} onChange={() => setWidth(i)} />
                <span>
                  <i className="easel-dot" style={{ width: value * 0.7 }} />
                </span>
              </label>
            ))}
          </fieldset>
          <button type="button" className="button small" disabled={empty} onClick={() => takeBack('undo')}>
            Undo
          </button>
          <button type="button" className="button small" disabled={empty} onClick={() => takeBack('clear')}>
            Clear
          </button>
          {full && <p role="status">The page is full. Undo or clear to keep drawing.</p>}
        </div>
      )}
    </div>
  );
}
