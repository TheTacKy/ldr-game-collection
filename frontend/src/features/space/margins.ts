import type { Floor, Point } from '../room/room';

/** Room to walk around the floor on this screen, in the floor's units. It's different on every screen. */
export interface Margins {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
export const NO_MARGINS: Margins = { left: 0, right: 0, top: 0, bottom: 0 };
type Area = Pick<Floor, 'width' | 'height' | 'border'>;

/**
 * The floor is the same for both people, but the space around it isn't. So everybody shares a border of one size, and
 * each screen stretches it to the room it has: at the edge of one screen is at the edge of the other.
 */
function stretch(value: number, size: number, before: number, after: number) {
  if (value < 0) return 0 + value * before; // Never minus zero.
  return value > size ? size + (value - size) * after : value;
}
const share = (margin: number, border: number) => (margin ? border / margin : 0);

/** From the shared floor to this screen. */
export const toScreen = ({ x, y }: Point, { width, height, border }: Area, m: Margins): Point => ({
  x: stretch(x, width, m.left / border, m.right / border),
  y: stretch(y, height, m.top / border, m.bottom / border),
});
/** From this screen to the shared floor. */
export const toFloor = ({ x, y }: Point, { width, height, border }: Area, m: Margins): Point => ({
  x: stretch(x, width, share(m.left, border), share(m.right, border)),
  y: stretch(y, height, share(m.top, border), share(m.bottom, border)),
});
/** The nearest place on this screen where nobody is cut off. */
export const inside = ({ x, y }: Point, { width, height }: Area, m: Margins): Point => ({
  x: Math.min(width + m.right, Math.max(-m.left, x)),
  y: Math.min(height + m.bottom, Math.max(-m.top, y)),
});
