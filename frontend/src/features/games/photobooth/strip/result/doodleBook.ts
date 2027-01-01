import { apply, costOf, isFull, MOST_POINTS, shown } from '../../../drawing/strokes';
import type { Sketch, Stroke, StrokeMessage } from '../../../drawing/strokes';
import type { Booth, DoodleMark } from '../../messages';

/** Points closer together than this add nothing you can see. */
const CLOSEST = 8;
const NOTHING: Sketch = { strokes: [], undone: [] };
type Point = readonly [number, number];
type Revision = 'undo' | 'redo' | 'clear';

/** What both drew on the strip, each on a layer of their own. Our marks show at once, and then go to the server. */
export class DoodleBook {
  /** The layout that was drawn on. */
  sheet = '';
  /** By person, in the same order on both devices. */
  private layers: Record<string, Sketch> = {};
  /** The set of photos these belong to. */
  private set = 0;
  /** Whether the server has answered since we connected. Until then, ours might not be the newest. */
  private isSynced = false;
  /** The last point of the line being drawn, and what of it hasn't been sent. */
  private pen: Point | null = null;
  private waiting: number[] = [];
  private listeners = new Set<(who: string | null) => void>();

  constructor(
    private me: string,
    private play: (message: { type: string; [field: string]: unknown }) => boolean,
  ) {}

  /** `listener` hears whose marks changed, or null for everybody's. */
  subscribe = (listener: (who: string | null) => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };
  private changed(who: string | null) {
    this.listeners.forEach((listener) => listener(who));
  }

  get mine() {
    return this.layers[this.me] ?? NOTHING;
  }
  get people() {
    return Object.keys(this.layers);
  }
  strokesOf(id: string): readonly Stroke[] {
    return this.layers[id]?.strokes ?? [];
  }
  /** The layers with something to see on a strip of this layout. */
  on(layout: string): Stroke[][] {
    if (layout !== this.sheet) return [];
    return Object.values(this.layers)
      .map(({ strokes }) => shown(strokes))
      .filter((strokes) => strokes.length > 0);
  }
  get hasMarks() {
    return this.on(this.sheet).length > 0;
  }

  /** How things stand on the server. We're ahead of it with our own marks, unless this is something new. */
  heard({ set, sheet, doodles }: Pick<Booth, 'set' | 'sheet' | 'doodles'>) {
    const isNew = !this.isSynced || set !== this.set || sheet !== this.sheet;
    const ours = this.layers[this.me];
    this.layers = structuredClone(doodles);
    if (!isNew && ours) this.layers[this.me] = ours;
    if (isNew) this.drop();
    Object.assign(this, { set, sheet, isSynced: true });
    this.changed(null);
  }
  /** Something the other person drew. */
  receive({ by, round, layout, ...mark }: DoodleMark) {
    const layer = this.layers[by];
    if (!layer || by === this.me || round !== this.set || layout !== this.sheet) return;
    apply(layer, mark as StrokeMessage);
    this.changed(by);
  }
  reconnect() {
    this.isSynced = false;
    this.drop();
  }
  /** Empty pages for another layout, before the server has said so. */
  turnTo(layout: string) {
    this.drop();
    this.sheet = layout;
    this.layers = Object.fromEntries(this.people.map((id) => [id, { strokes: [], undone: [] }]));
    this.changed(null);
  }

  /** Starts a line. Returns whether there is one now. */
  begin(style: Omit<Stroke, 'points'>, at: Point) {
    this.end();
    if (!this.isSynced || !this.layers[this.me] || isFull(this.mine.strokes)) return false;
    this.pen = at;
    this.change({ type: 'stroke', ...style, points: [...at] });
    return true;
  }
  /** Goes on with it. Sent by the next `flush`. */
  draw(points: readonly Point[]) {
    if (!this.pen) return;
    let room = MOST_POINTS - costOf(shown(this.mine.strokes));
    for (const next of points) {
      if (Math.hypot(next[0] - this.pen[0], next[1] - this.pen[1]) < CLOSEST) continue;
      if (room-- < 1) break;
      this.pen = next;
      apply(this.mine, { type: 'more', points: [...next] });
      this.waiting.push(...next);
    }
    this.changed(this.me);
  }
  flush() {
    if (this.waiting.length) this.send({ type: 'more', points: this.waiting });
    this.waiting = [];
  }
  end() {
    this.flush();
    this.pen = null;
  }
  /** A line still being drawn ends first, or the rest of it would join the one before. */
  revise(type: Revision) {
    this.end();
    if (!this.isSynced) return;
    const { strokes, undone } = this.mine;
    if ((type === 'undo' ? strokes : type === 'redo' ? undone : shown(strokes)).length) this.change({ type });
  }

  /** Forgets the line being drawn. */
  private drop() {
    this.pen = null;
    this.waiting = [];
  }
  private change(message: StrokeMessage) {
    apply(this.mine, message);
    this.send(message);
    this.changed(this.me);
  }
  private send(message: StrokeMessage) {
    this.play({ ...message, round: this.set, layout: this.sheet });
  }
}
