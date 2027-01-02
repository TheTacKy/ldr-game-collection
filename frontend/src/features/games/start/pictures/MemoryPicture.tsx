import { useId } from 'react';
import { PICTURES } from '../../memory/pictures';

const UP: Record<number, string> = { 1: 'yellow-star', 6: 'pink-heart', 8: 'yellow-star' };
/** Nobody puts cards down quite straight. */
const TILT = [-2, 1.5, -1, 2, -1.5, 1, 1.5, -2, 1, -1, 2, -1.5];

/** Cards on a table. Two that belong together are face up. */
export const MemoryPicture = () => {
  const stripes = useId();
  return (
    <svg viewBox="0 0 540 420">
      <pattern id={stripes} width="20" height="20" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <path d="M0 0h20v20H0z" fill="#2c4a63" />
        <path d="M0 0h10v20H0z" fill="#35566f" />
      </pattern>
      {TILT.map((turn, i) => {
        const face = UP[i];
        return (
          <g key={i} transform={`translate(${(i % 4) * 136 + 66} ${Math.floor(i / 4) * 141 + 69}) rotate(${turn})`}>
            <rect
              {...{ x: -60, y: -63, width: 120, height: 126, rx: 12 }}
              fill={face ? '#fff' : `url(#${stripes})`}
              stroke="#1c1e20"
              strokeWidth={face ? 3 : 0}
            />
            {face && <g transform="translate(-40 -40) scale(.8)">{PICTURES[face]}</g>}
          </g>
        );
      })}
    </svg>
  );
};
