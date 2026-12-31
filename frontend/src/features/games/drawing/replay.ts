import { shown, type Stroke } from './strokes';

/** A replay takes this long for each point, within the two limits. */
const POINT_MS = 5;
const SHORTEST_MS = 2000;
const LONGEST_MS = 8000;

const pointsIn = (strokes: readonly Stroke[]) => strokes.reduce((sum, s) => sum + s.points.length / 2, 0);

export const replayMs = (strokes: readonly Stroke[]) =>
  Math.min(LONGEST_MS, Math.max(SHORTEST_MS, pointsIn(shown(strokes)) * POINT_MS));

/** The drawing when `share` (0 to 1) of its points are on the page. A line may be part-drawn, anything else is whole. */
export function frameAt(strokes: Stroke[], share: number): Stroke[] {
  const all = shown(strokes);
  let left = Math.floor(pointsIn(all) * share);
  const frame: Stroke[] = [];
  for (const stroke of all) {
    const count = stroke.points.length / 2;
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
