import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Point } from '../room/room';
import { facing } from './facing';
import type { Look } from './look';
import { Avatar } from './people';

/** Longer than the gap between two steps from the other side, so their legs don't stutter. */
const STOPPED_MS = 160;

interface Props {
  name: string;
  look: Look;
  face?: string;
  place: Point;
  style: CSSProperties;
  /** Somebody else, whose steps arrive in small jumps. */
  other: boolean;
  away: boolean;
}

/** Somebody on the floor. Their legs move whenever their place does. */
export function Walker({ name, look, face, place, style, other, away }: Props) {
  const last = useRef(place);
  const [walking, setWalking] = useState(false);
  const [left, setLeft] = useState(false);
  const { x, y } = place;
  useEffect(() => {
    const from = last.current;
    last.current = { x, y };
    if (from.x === x && from.y === y) return;
    setLeft((was) => facing(was, from, { x, y }));
    setWalking(true);
    const timer = setTimeout(() => setWalking(false), STOPPED_MS);
    return () => clearTimeout(timer);
  }, [x, y]);
  return (
    <div className={`walker${other ? ' is-other' : ''}`} data-away={away || undefined} style={style}>
      <span className="walker-name">{name}</span>
      <Avatar look={look} face={face} walking={walking} left={left} />
    </div>
  );
}
