import { useRef } from 'react';
import type { Path } from '../room/places';
import type { Floor, Point } from '../room/room';
import { PathDots } from '../space/PathDots';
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
  other: boolean;
  away: boolean;
}

/** Somebody on the floor, with the dots that lead to where they are going. */
export function Walker({ name, look, face, start, where, subscribe, path, floor, other, away }: Props) {
  const body = useRef<HTMLDivElement>(null);
  const { walking, left, dots, passed } = useStroll(body, { start, where, subscribe, path, width: floor.width, other });
  return (
    <>
      {dots.length > 0 && <PathDots dots={dots} passed={passed} other={other} floor={floor} />}
      <div ref={body} className={`walker${other ? ' is-other' : ''}`} data-away={away || undefined}>
        <span className="walker-name">{name}</span>
        <Avatar look={look} face={face} walking={walking} left={left} />
      </div>
    </>
  );
}
