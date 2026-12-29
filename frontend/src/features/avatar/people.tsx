import type { ReactNode } from 'react';

interface Look {
  id: string;
  name: string;
  skin: string;
  top: string;
  legs: string;
  shoes: string;
  /** Behind the head. */
  back?: ReactNode;
  /** In front of it. */
  hair: ReactNode;
}

const hair = (colour: string, path: string) => <path d={path} fill={colour} />;

/** Told apart by their hair and hats as well as by colour. They all look to the right, and are flipped to walk left. */
export const LOOKS: readonly Look[] = [
  {
    ...{ id: 'short', name: 'Short hair', skin: '#e9b48f', top: '#3f78c4', legs: '#2f3b52', shoes: '#fff' },
    hair: hair('#4a2f22', 'M11 29C8 12 20 4 34 5c14 0 22 10 19 23-3-6-7-9-10-13-6 5-17 6-25 5-2 3-3 6-7 9z'),
  },
  {
    ...{ id: 'bun', name: 'Bun', skin: '#f3cba8', top: '#e2604f', legs: '#5b4a7d', shoes: '#fff' },
    back: <circle cx="24" cy="6.5" r="7.5" fill="#8c4a24" />,
    hair: hair('#8c4a24', 'M11 31C8 14 19 7 32 7s25 8 21 23c-3-9-10-13-18-14-7 6-16 8-20 8-2 2-2 5-4 7z'),
  },
  {
    ...{ id: 'curls', name: 'Curls', skin: '#8d5a3b', top: '#f0b63c', legs: '#36506b', shoes: '#fff' },
    back: (
      <path
        d="M8 32a8 8 0 0 1 0-13A9 9 0 0 1 17 7a10 10 0 0 1 17-3 9 9 0 0 1 15 5 9 9 0 0 1 8 12 8 8 0 0 1-1 12 8 8 0 0 1-7 10H15a8 8 0 0 1-7-11z"
        fill="#2b1d18"
      />
    ),
    hair: hair('#2b1d18', 'M12 27c-1-12 9-20 21-20 11 0 20 7 19 19-4-1-5-5-9-5s-5-3-9-3-6 4-10 3-8 2-12 6z'),
  },
  {
    ...{ id: 'long', name: 'Long hair', skin: '#d99c74', top: '#4fa07c', legs: '#3a3a44', shoes: '#fff' },
    back: hair(
      '#1f1a1c',
      'M9 30C6 12 18 4 32 4s26 9 23 27c-1 8 1 16 3 23-8 2-14 1-18-1H22c-5 3-11 3-16 1 3-7 4-16 3-24z',
    ),
    hair: hair('#1f1a1c', 'M11 33C8 15 19 7 32 7s24 9 21 26c-3-7-6-12-11-17-9 2-20 3-25 2-3 4-4 9-6 15z'),
  },
  {
    ...{ id: 'cap', name: 'Cap', skin: '#a86d48', top: '#8a5bb0', legs: '#46586a', shoes: '#fff' },
    hair: (
      <>
        {hair('#2b1d18', 'M11 31c-1-4-1-7 0-10h8c-1 4-3 8-8 10z')}
        <path d="M11 22C11 10 20 5 32 5s20 6 21 16c4 0 8 1 9 4-9 2-34 1-51-3z" fill="#d8453c" />
      </>
    ),
  },
  {
    ...{ id: 'beanie', name: 'Beanie', skin: '#f6d4b8', top: '#d98a3d', legs: '#39465c', shoes: '#fff' },
    hair: (
      <>
        {hair('#c98a3c', 'M11 33c-2-5-1-9 0-12h6c0 4-2 9-6 12z')}
        <circle cx="31" cy="3.5" r="3.5" fill="#fff" />
        <path d="M11 18C12 9 21 5 32 5s20 4 21 13z" fill="#2f7f8f" />
        <rect x="9" y="16" width="46" height="8" rx="4" fill="#54a5b5" />
      </>
    ),
  },
];
/** What the body wears under somebody's own face. */
const PLAIN = { skin: '#d5d9db', top: '#5b7fa8', legs: '#38414d', shoes: '#fff' };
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
  id: string;
  /** Their own cut-out face, for the `face` avatar. */
  face?: string;
  walking?: boolean;
  /** Which way they look. */
  left?: boolean;
}

/** A small person with a big head. Always shown beside a name, so it says nothing by itself. */
export function Avatar({ id, face, walking, left }: Props) {
  const look = LOOKS.find((l) => l.id === id);
  const { skin, top, legs, shoes } = look ?? PLAIN;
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
          {id === 'face' && face ? (
            // Their own head isn't flipped with the body, or the picture would swap sides at every turn.
            <image className="own-face" href={face} x="8" y="-6" width="48" height="63.4" />
          ) : (
            <g stroke={INK} strokeWidth="2">
              {look?.back}
              <ellipse cx="32" cy="31" rx="21.5" ry="22.5" fill={skin} strokeDasharray={look ? undefined : '5 5'} />
              {look && (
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
                  {look.hair}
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
