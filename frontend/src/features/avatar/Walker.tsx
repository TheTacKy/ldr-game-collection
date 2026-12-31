import { useCallback, useMemo, useRef } from 'react';
import type { Path } from '../room/places';
import type { Floor, Point } from '../room/room';
import { toScreen } from '../space/margins';
import { PathDots } from '../space/PathDots';
import type { Surroundings } from '../space/useMargins';
import { useStroll } from '../space/useStroll';
import type { Look } from './look';
import { Avatar } from './people';

interface Props {
  name: string;
  look: Look;
  face?: string;
  /** Where they are first drawn. */
  start: Point;
  /** Where they are by now. */
  where: () => Point;
  /** Wakes the drawing when the local avatar moves without a React render. */
  subscribe?: (listener: () => void) => () => void;
  /** The game they are walking to, if they clicked one. */
  path: Path | null;
  floor: Floor;
  around: Surroundings;
  other: boolean;
  away: boolean;
}

/** Pixels between a name and the edge of the page. */
const NAME_GAP = 6;

/** Somebody on the floor or around it, with the dots that lead to where they are going. */
export function Walker({ name, look, face, start, where, subscribe, path, floor, around, other, away }: Props) {
  const body = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const { margins, page, scale } = around;
  const onScreen = (point: Point) => toScreen(point, floor, margins);
  const shown = useMemo(
    () => path && { from: toScreen(path.from, floor, margins), to: toScreen(path.to, floor, margins) },
    [path, floor, margins],
  );
  /** A name is wider than its body, so near the edge it moves over to stay readable. */
  const placed = useCallback(
    ({ x }: Point) => {
      const half = label.current!.offsetWidth / 2 + NAME_GAP,
        before = (x + page.left) * scale - half,
        after = (floor.width + page.right - x) * scale - half;
      const over = before < 0 ? -before : Math.min(0, after);
      label.current!.style.marginLeft = `${over.toFixed(1)}px`;
    },
    [page, scale, floor.width],
  );
  const { walking, left, dots, passed } = useStroll(body, {
    start: onScreen(start),
    where: () => onScreen(where()),
    subscribe,
    placed,
    path: shown,
    width: floor.width,
    other,
  });
  return (
    <>
      {dots.length > 0 && <PathDots dots={dots} passed={passed} other={other} floor={floor} />}
      <div ref={body} className={`walker${other ? ' is-other' : ''}`} data-away={away || undefined}>
        <span ref={label} className="walker-name">
          {name}
        </span>
        <Avatar look={look} face={face} walking={walking} left={left} />
      </div>
    </>
  );
}
