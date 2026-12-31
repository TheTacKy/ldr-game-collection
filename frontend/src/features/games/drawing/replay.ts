import { oneMoreFill } from './gently';
import { shown, type Stroke } from './strokes';

/** A replay takes this long for each point, within the two limits. */
const POINT_MS = 5;
const SHORTEST_MS = 2000;
const LONGEST_MS = 8000;
/** A fill is one point, but takes about 45 ms to paint. */
const FILL_POINTS = 9;
/** The furthest one frame can take the replay, so that a slow one doesn't make it jump. */
const LONGEST_STEP_MS = 100;

const weightOf = (s: Stroke) => (s.tool === 'fill' ? FILL_POINTS : s.points.length / 2);
const pointsIn = (strokes: readonly Stroke[]) => strokes.reduce((sum, s) => sum + weightOf(s), 0);

export const replayMs = (strokes: readonly Stroke[]) =>
  Math.min(LONGEST_MS, Math.max(SHORTEST_MS, pointsIn(shown(strokes)) * POINT_MS));

/** The drawing when `share` (0 to 1) of its points are on the page. A line may be part-drawn, anything else is whole. */
export function frameAt(strokes: Stroke[], share: number): Stroke[] {
  const all = shown(strokes);
  let left = Math.floor(pointsIn(all) * share);
  const frame: Stroke[] = [];
  for (const stroke of all) {
    const count = weightOf(stroke);
    if (left < count) {
      if (left && (stroke.tool === 'brush' || stroke.tool === 'eraser'))
        frame.push({ ...stroke, points: stroke.points.slice(0, left * 2) });
      break;
    }
    frame.push(stroke);
    left -= count;
  }
  return frame;
}

/**
 * A replay, one frame at a time: give it the time since the last frame, and it says what to paint. There is never more
 * than one new fill to do, and the clock waits until the picture has caught up with it.
 */
export function replayOf(strokes: Stroke[]) {
  const ms = replayMs(strokes);
  let clock = 0,
    fills = 0,
    caughtUp = true;
  return (elapsed: number) => {
    if (caughtUp) clock = Math.min(ms, clock + Math.min(elapsed, LONGEST_STEP_MS));
    const wanted = frameAt(strokes, clock / ms),
      part = oneMoreFill(wanted, fills);
    fills = part.filter((s) => s.tool === 'fill').length;
    caughtUp = part === wanted;
    return { part, done: caughtUp && clock === ms };
  };
}
