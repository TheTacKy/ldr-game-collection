import { STARTERS, type Look } from '../../../avatar/look';
import { Avatar } from '../../../avatar/people';

interface Props {
  /** How they look in the room. Their own photo is left out, as it's only for their own screens. */
  look: Look | undefined;
  /** Where their feet are. */
  x: number;
  y: number;
  /** How many times larger than their drawing, which is 64 by 100. */
  size: number;
  left?: boolean;
}

/** One of the two people, in a picture of a game. */
export const Someone = ({ look = STARTERS.short, x, y, size, left }: Props) => (
  <g transform={`translate(${x - 32 * size} ${y - 94 * size}) scale(${size})`}>
    <svg width="64" height="100" style={{ width: 64, height: 100, overflow: 'visible' }}>
      <Avatar look={look && { ...look, ownFace: false }} left={left} />
    </svg>
  </g>
);

/** What somebody says. Its tail points down at `to`. */
export function Bubble({ x, y, width, to, children }: BubbleProps) {
  const [left, top] = [x - width / 2, y - 32];
  return (
    <g>
      <path
        d={`M${left + 20} ${top}h${width - 40}a20 20 0 0 1 20 20v24a20 20 0 0 1-20 20H${to + 14}L${to} ${top + 88}l-8-24H${left + 20}a20 20 0 0 1-20-20V${top + 20}a20 20 0 0 1 20-20z`}
        fill="#fff"
        stroke="#1c1e20"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <text x={x} y={y + 9} fontSize="27">
        {children}
      </text>
    </g>
  );
}
interface BubbleProps {
  x: number;
  y: number;
  width: number;
  to: number;
  children: string;
}
