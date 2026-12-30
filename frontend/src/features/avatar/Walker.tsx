import { useRef } from 'react';
import type { Path } from '../room/places';
import type { Floor, Point } from '../room/room';
import { PathDots } from '../space/PathDots';
import { useStroll } from '../space/useStroll';
import { lookOf } from './look';
import { Avatar } from './people';

interface Props {
  name: string;
  avatar: string;
  face?: string;
  /** Where they are first drawn. */
  start: Point;
  /** Where they are by now. */
  where: () => Point;
  /** The game they are walking to, if they clicked one. */
  path: Path | null;
  floor: Floor;
  other: boolean;
  away: boolean;
}

/** Somebody on the floor, with the dots that lead to where they are going. */
export function Walker({ name, avatar, face, start, where, path, floor, other, away }: Props) {
  const body = useRef<HTMLDivElement>(null);
  const { walking, left, dots, passed } = useStroll(body, { start, where, path, width: floor.width, other });
  return (
    <>
      {dots.length > 0 && <PathDots dots={dots} passed={passed} other={other} floor={floor} />}
      <div ref={body} className={`walker${other ? ' is-other' : ''}`} data-away={away || undefined}>
        <span className="walker-name">{name}</span>
        <Avatar look={lookOf(avatar)} face={face} walking={walking} left={left} />
      </div>
    </>
  );
}
