import type { CSSProperties } from 'react';
import type { Floor, Point } from '../room/room';

interface Props {
  dots: readonly Point[];
  passed: number;
  /** The other person's dots are hollow. */
  other: boolean;
  floor: Pick<Floor, 'width' | 'height'>;
}

/** Leads from somebody to the game they are walking to. Only decoration: the status line says who waits where. */
export const PathDots = ({ dots, passed, other, floor }: Props) => (
  <svg className={`path${other ? ' is-other' : ''}`} viewBox={`0 0 ${floor.width} ${floor.height}`} aria-hidden="true">
    {dots.map(({ x, y }, i) => (
      <circle
        key={i}
        cx={x}
        cy={y}
        r={i === dots.length - 1 ? 7 : 4.5}
        data-passed={i < passed || undefined}
        style={{ '--turn': i } as CSSProperties}
      />
    ))}
  </svg>
);
