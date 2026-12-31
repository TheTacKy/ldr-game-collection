import { PAGE, type Tool } from './strokes';

type Place = readonly [x: number, y: number];

/** The tool as the server knows it. */
export const toolOf = (tool: Exclude<Tool, 'clear'>, filled: boolean): Exclude<Tool, 'clear'> =>
  filled && tool === 'box' ? 'solidBox' : filled && tool === 'oval' ? 'solidOval' : tool;

/** The two corners of a shape. `even`, with Shift, makes a square or a circle, and a line flat, upright or halfway. */
export function corners(tool: Tool, from: Place, to: Place, even = false): number[] {
  if (!even) return [...from, ...to];
  const [x, y] = from,
    dx = to[0] - x,
    dy = to[1] - y,
    wide = Math.abs(dx),
    high = Math.abs(dy);
  if (tool === 'line' && high < wide / 2) return [x, y, to[0], y];
  if (tool === 'line' && wide < high / 2) return [x, y, x, to[1]];
  // As far as the page goes that way.
  const room = Math.min(dx < 0 ? x : PAGE.width - x, dy < 0 ? y : PAGE.height - y);
  const side = Math.min(Math.max(wide, high), room);
  return [x, y, x + (dx < 0 ? -side : side), y + (dy < 0 ? -side : side)];
}
