import type { ReactNode } from 'react';
import { colourOf, type Look } from './look';

interface Hair {
  /** Behind the head. */
  back?: (colour: string) => ReactNode;
  /** In front of it. */
  front: (colour: string) => ReactNode;
}
const lock = (d: string) => (colour: string) => <path d={d} fill={colour} />;

const HAIR: Readonly<Record<string, Hair>> = {
  short: { front: lock('M11 29C8 12 20 4 34 5c14 0 22 10 19 23-3-6-7-9-10-13-6 5-17 6-25 5-2 3-3 6-7 9z') },
  bun: {
    back: (colour) => <circle cx="24" cy="6.5" r="7.5" fill={colour} />,
    front: lock('M11 31C8 14 19 7 32 7s25 8 21 23c-3-9-10-13-18-14-7 6-16 8-20 8-2 2-2 5-4 7z'),
  },
  curls: {
    back: lock(
      'M8 32a8 8 0 0 1 0-13A9 9 0 0 1 17 7a10 10 0 0 1 17-3 9 9 0 0 1 15 5 9 9 0 0 1 8 12 8 8 0 0 1-1 12 8 8 0 0 1-7 10H15a8 8 0 0 1-7-11z',
    ),
    front: lock('M12 27c-1-12 9-20 21-20 11 0 20 7 19 19-4-1-5-5-9-5s-5-3-9-3-6 4-10 3-8 2-12 6z'),
  },
  long: {
    back: lock('M9 30C6 12 18 4 32 4s26 9 23 27c-1 8 1 16 3 23-8 2-14 1-18-1H22c-5 3-11 3-16 1 3-7 4-16 3-24z'),
    front: lock('M11 33C8 15 19 7 32 7s24 9 21 26c-3-7-6-12-11-17-9 2-20 3-25 2-3 4-4 9-6 15z'),
  },
};
const EXTRAS: Readonly<Record<string, ReactNode>> = {
  cap: <path d="M11 22C11 10 20 5 32 5s20 6 21 16c4 0 8 1 9 4-9 2-34 1-51-3z" fill="#d8453c" />,
  beanie: (
    <>
      <circle cx="31" cy="3.5" r="3.5" fill="#fff" />
      <path d="M11 18C12 9 21 5 32 5s20 4 21 13z" fill="#2f7f8f" />
      <rect x="9" y="16" width="46" height="8" rx="4" fill="#54a5b5" />
    </>
  ),
};
const INK = 'var(--ink)';

const Limb = ({ part, d, colour }: { part: string; d: string; colour: string }) => (
  <g className={part}>
    <path d={d} stroke={INK} strokeWidth="9" />
    <path d={d} stroke={colour} strokeWidth="5.5" />
  </g>
);
const Leg = ({ part, x, colour, shoes }: { part: string; x: number; colour: string; shoes: string }) => (
  <g className={part}>
    <path d={`M${x} 72v16`} stroke={INK} strokeWidth="10" />
    <path d={`M${x} 72v16`} stroke={colour} strokeWidth="6.5" />
    <path d={`M${x - 5} 95v-3c0-3 3-5 6-5 4 0 8 3 8 8z`} fill={shoes} stroke={INK} strokeWidth="2" />
  </g>
);

interface Props {
  /** Nothing yet, before they have picked: a plain body with an empty outline for a head. */
  look?: Look;
  /** Their own cut-out face, worn when the look says so. */
  face?: string;
  walking?: boolean;
  /** Which way they look. */
  left?: boolean;
}

/** A small person with a big head. Always shown beside a name, so it says nothing by itself. */
export function Avatar({ look, face, walking, left }: Props) {
  const skin = (look && !look.ownFace && colourOf('skin', look.skin)) || '#d5d9db',
    top = (look && colourOf('topColour', look.topColour)) || '#5b7fa8',
    legs = (look && colourOf('bottomColour', look.bottomColour)) || '#38414d',
    shoes = '#fff',
    hair = (look && colourOf('hairColour', look.hairColour)) || '#4a2f22';
  const drawn = look && !look.ownFace;
  const style = drawn && look.hair !== 'none' ? (HAIR[look.hair] ?? HAIR.short) : undefined;
  return (
    <svg
      className={`avatar${walking ? ' is-walking' : ''}${left ? ' is-left' : ''}`}
      viewBox="0 0 64 100"
      aria-hidden="true"
    >
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <Leg part="leg far" x={36} colour={legs} shoes={shoes} />
        <Leg part="leg near" x={28} colour={legs} shoes={shoes} />
        <g className="upper">
          <Limb part="arm far" d="M39 59l5 13" colour={skin} />
          <path
            d="M23 58c0-4 4-6 9-6s9 2 9 6l1 16c0 2-1 3-3 3H25c-2 0-3-1-3-3z"
            fill={top}
            stroke={INK}
            strokeWidth="2"
          />
          {look?.ownFace && face ? (
            // Their own head isn't flipped with the body, or the picture would swap sides at every turn.
            <image className="own-face" href={face} x="8" y="-6" width="48" height="63.4" />
          ) : (
            <g stroke={INK} strokeWidth="2">
              {style?.back?.(hair)}
              <ellipse cx="32" cy="31" rx="21.5" ry="22.5" fill={skin} strokeDasharray={drawn ? undefined : '5 5'} />
              {drawn && (
                <>
                  <g fill={INK} stroke="none">
                    <ellipse cx="29" cy="33" rx="2.5" ry="3.4" />
                    <ellipse cx="43" cy="33" rx="2.5" ry="3.4" />
                  </g>
                  <g fill="#e8705f" stroke="none" opacity="0.45">
                    <circle cx="23" cy="40" r="3.6" />
                    <circle cx="48" cy="40" r="3" />
                  </g>
                  <path d="M32 42c2 3.6 7 3.6 9 0" />
                  {style?.front(hair)}
                  {look.extras.map(({ id }) => (
                    <g key={id}>{EXTRAS[id]}</g>
                  ))}
                </>
              )}
            </g>
          )}
          <Limb part="arm near" d="M25 59l-5 13" colour={skin} />
        </g>
      </g>
    </svg>
  );
}
