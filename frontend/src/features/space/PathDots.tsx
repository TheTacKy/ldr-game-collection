import type { Floor, Point } from '../room/room';

interface Props {
  dots: readonly Point[];
  passed: number;
  floor: Pick<Floor, 'width' | 'height'>;
}

/** Leads from somebody to their clicked destination. */
export const PathDots = ({ dots, passed, floor }: Props) => (
  <svg className="path" viewBox={`0 0 ${floor.width} ${floor.height}`} aria-hidden="true">
    {dots.map(({ x, y }, i) => (
      <circle key={i} cx={x} cy={y} r={i === dots.length - 1 ? 7 : 4.5} data-passed={i < passed || undefined} />
    ))}
  </svg>
);
