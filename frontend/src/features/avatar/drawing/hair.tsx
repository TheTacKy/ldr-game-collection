import type { ReactNode } from 'react';
import { Crease, LINE, LINE_WIDTH, Shade, Shape, Shine } from './ink';

type Drawn = (colour: string) => ReactNode;
interface Hair {
  /** Behind the head and body. */
  back?: Drawn;
  /** In front of the head. */
  front: Drawn;
  /** Styles too tall for a cap or beanie lie flat under one. */
  flat?: { back?: Drawn; front?: Drawn };
  /** Whether it hides the ears. */
  overEars?: boolean;
}

/** A bumpy edge through these points, as a run of round curls. */
const puffs = (points: readonly (readonly [number, number])[], roundness = 0.56) =>
  points
    .map(([x, y], i) => {
      const [fromX, fromY] = points[i - 1] ?? points.at(-1)!;
      const r = (Math.hypot(x - fromX, y - fromY) * roundness).toFixed(1);
      return i ? `A${r} ${r} 0 0 1 ${x} ${y}` : `M${x} ${y}`;
    })
    .join('');
const ring = (cx: number, cy: number, rx: number, ry: number, count: number) =>
  Array.from({ length: count + 1 }, (_, i) => {
    const turn = ((i % count) / count) * 2 * Math.PI - Math.PI / 2;
    return [+(cx + rx * Math.cos(turn)).toFixed(1), +(cy + ry * Math.sin(turn)).toFixed(1)] as const;
  });

const AFRO_LINE = puffs([
  [56, 34],
  [51, 27],
  [44.5, 23.5],
  [36.5, 22],
  [27.5, 22],
  [19.5, 23.5],
  [13, 27],
  [8, 34],
]);
const AFRO_LOW = puffs([
  [56, 37],
  [51, 32],
  [44, 30],
  [36, 29],
  [28, 29],
  [20, 30],
  [13, 32],
  [8, 37],
]);
const SHINE = 'M16.5 14.5C20 11 25 9 30 8.6';
const swept: Drawn = (colour) => (
  <Shape
    d="M8 33C5 16 16 5.5 32 5.5S59 16 56 33C54.5 27 50 20.5 43 17.5 36 15 28 15 21 17.5 14 20.5 9.5 27 8 33z"
    fill={colour}
  >
    <Shine d="M17 13C21 9.8 26 8.4 31 8.2" />
    <Crease d="M25 15.6C26 12 28 9.5 30.5 7.5M39 15.6C38.5 12.5 37 10 35 8M16 20C17 16.5 19 13.5 21.5 11.5" />
  </Shape>
);

/** Pulled back under a hat, with a little showing at the temples. */
const tucked: Drawn = (colour) => (
  <Shape
    d="M7.5 39C5 32 5.5 26 7 20H57C58.5 26 59 32 56.5 39 55 33 52 30 47 28.8 40 27.4 24 27.4 17 28.8 12 30 9 33 7.5 39z"
    fill={colour}
  />
);

export const HAIR: Readonly<Record<string, Hair>> = {
  short: {
    front: (colour) => (
      <Shape
        d="M8 35C4 17 14 5.5 28 5 29 3.5 32 2.5 34.5 3 33.8 3.8 33.8 4.5 34.5 5 50 5 60 18 56 35 54.5 32.5 53.5 29 52 24.5 46 25.5 40 23 36.5 18.5 31 24 22 26.5 14 25 12 28 10.5 31.5 8 35z"
        fill={colour}
      >
        <Shine d={SHINE} />
        <Crease d="M36.5 18.5C35 16.5 34.5 14.5 34.5 12.5M23 24.5C26 23 28.5 21 30 18.5" />
      </Shape>
    ),
  },
  fringe: {
    overEars: true,
    front: (colour) => (
      <Shape
        d="M7 41C2.5 18 14 4.5 32 4.5S61.5 18 57 41C54 39 52.5 35 52 28.5 48.5 29.8 45 29.8 42 28.6 38.5 30 35 30 32 28.8 28.5 30 25 30 22 28.6 18.5 29.8 15 29.5 12 28.5 11.5 35 10 39 7 41z"
        fill={colour}
      >
        <Shine d={SHINE} />
        <Crease d="M22 28.6C21.5 24.5 22.5 20.5 24.5 17.5M32 28.8V20M42 28.6C42.5 24.5 41.5 20.5 39.5 17.5" />
      </Shape>
    ),
  },
  bob: {
    overEars: true,
    back: (colour) => (
      <Shape d="M5 42C1 16 14 4.5 32 4.5S63 16 59 42C60 48 58 53.5 51 54.5L13 54.5C6 53.5 4 48 5 42z" fill={colour}>
        <Shade d="M12 40H52V54H12z" by={0.16} />
      </Shape>
    ),
    // The outer edges follow the back exactly, so that the two layers share one outline.
    front: (colour) => (
      <Shape
        d="M5 42C1 16 14 4.5 32 4.5S63 16 59 42C59 46 57.5 49.5 54.5 51 51 46 50.5 39 51 30.5 42 29.5 32 25 26.5 17 23.5 23.5 18.5 28 13 30.5 13.5 39 13 46 9.5 51 6.5 49.5 5 46 5 42z"
        fill={colour}
      >
        <Shine d={SHINE} />
        <Crease d="M26.5 17C26.2 14 27 11 28.5 8.5M55 29C55.8 34 55.8 39 55 44M9 29C8.2 34 8.2 39 9 44" />
      </Shape>
    ),
  },
  long: {
    overEars: true,
    back: (colour) => (
      <Shape
        d="M6 34C3 14 15 4.5 32 4.5S61 14 58 34C58 39 58 44 58.6 49 59.2 56 60.5 62 62 68 60 72 56 71 54 70 53 74.5 48 75 45 72H19C16 75 11 74.5 10 70 8 71 4 72 2 68 3.5 62 4.8 56 5.4 49 6 44 6 39 6 34z"
        fill={colour}
      >
        <Shade d="M14 40H50V71H14z" by={0.16} />
        <Crease d="M9.5 52C9.5 58 8.5 63 8 66M54.5 52C54.5 58 55.5 63 56 66" />
      </Shape>
    ),
    front: (colour) => (
      <Shape
        d="M5.4 49C6 44 6 39 6 34 3 14 15 4.5 32 4.5S61 14 58 34C58 39 58 44 58.6 49 53.5 46.5 51.5 38 51 30.5 43 28 35.5 22 32 13.5 28.5 22 21 28 13 30.5 12.5 38 10.5 46.5 5.4 49z"
        fill={colour}
      >
        <Shine d={SHINE} />
        <Crease d="M32 13.5V6.5M54.5 26C55.2 31 55 36 55.3 41M9.5 26C8.8 31 9 36 8.7 41" />
      </Shape>
    ),
  },
  bun: {
    back: (colour) => (
      <Shape d="M32 -3.5A7.8 7.8 0 1 1 31.99 -3.5z" fill={colour}>
        <Crease d="M27.5 4C28 1 31 -0.5 34 0.5" />
        <Shine d="M27 1.5C27.8 0 29 -1 30.5 -1.3" width={1.3} />
      </Shape>
    ),
    front: swept,
    flat: {
      back: (colour) => (
        <Shape d="M52 41A7.5 7.5 0 1 1 51.99 41z" fill={colour}>
          <Crease d="M54 45C57 45.5 57.5 49.5 55 51.5" />
        </Shape>
      ),
      front: tucked,
    },
  },
  ponytail: {
    // On the far side from where they are going, so that it trails behind.
    back: (colour) => (
      <Shape d="M15 12C5 5 -5 14 -2 32 -1 40 3 46 9 49 8 42 11 32 18 23z" fill={colour}>
        <Crease d="M9 13C3 17 1.5 27 4 38" />
        <Shine d="M3 14.5C0.8 18 0 22 0.2 26" width={1.4} />
      </Shape>
    ),
    front: (colour) => (
      <>
        {swept(colour)}
        <path d="M11.5 11.5L16 17.5" stroke={LINE} strokeWidth="6" />
        <path d="M11.5 11.5L16 17.5" stroke="#f2a7a0" strokeWidth="2.8" />
      </>
    ),
    flat: {
      back: (colour) => (
        <Shape d="M12 26C2 26 -5 36 -1 52 0 56 4 60 9 61 7 54 10 46 17 40z" fill={colour}>
          <Crease d="M6 31C1.5 36 1.5 44 4 52" />
        </Shape>
      ),
      front: tucked,
    },
  },
  curls: {
    back: (colour) => (
      <Shape d={`${puffs(ring(32, 27, 27.5, 24, 13))}z`} fill={colour}>
        <Shade d="M12 34H52V46H12z" by={0.16} />
      </Shape>
    ),
    front: (colour) => (
      <Shape
        d={`${puffs([
          [9, 34],
          [5.5, 26],
          [7.5, 17],
          [14, 9.5],
          [23, 5],
          [33, 3.5],
          [43, 5.5],
          [51.5, 11],
          [57, 19],
          [58, 27.5],
          [55, 35],
        ])}${puffs([
          [55, 35],
          [51, 27.5],
          [43.5, 24.5],
          [35.5, 23],
          [27.5, 23.5],
          [19.5, 25],
          [12.5, 28],
          [9, 34],
        ]).replace(/^M/, 'L')}z`}
        fill={colour}
      >
        <Shine d="M15 13.5C17 11 19.5 9.5 22 9M27 7.5C29 6.8 31 6.6 33 6.8" />
        <Crease d="M20 18A4 4 0 0 1 27 16M34 15A4 4 0 0 1 41.5 15M45 20A3.5 3.5 0 0 1 51 20.5M12 22A3.5 3.5 0 0 1 16.5 20" />
      </Shape>
    ),
    flat: {
      front: (colour) => (
        <Shape
          d={`${puffs([
            [8, 38],
            [4.5, 31],
            [6, 23],
          ])}L58 23${puffs([
            [58, 23],
            [59.5, 31],
            [56, 38],
          ]).replace(/^M/, 'L')}${puffs([
            [56, 38],
            [51, 32],
            [43.5, 29.5],
            [35.5, 28.5],
            [27.5, 28.5],
            [19.5, 29.5],
            [13, 32],
            [8, 38],
          ]).replace(/^M/, 'L')}z`}
          fill={colour}
        />
      ),
      back: (colour) => <Shape d={`${puffs(ring(32, 33, 26, 17, 12))}z`} fill={colour} />,
    },
  },
  afro: {
    back: (colour) => (
      <Shape d={`${puffs(ring(32, 24, 31, 26, 20))}z`} fill={colour}>
        <Shine d="M9 13C12 7.5 17 3.5 23 1.5" width={2} />
        <Crease d="M8 27A3 3 0 0 1 8 32M56 27A3 3 0 0 0 56 32M44 3A3 3 0 0 1 49 6" />
      </Shape>
    ),
    // The hairline is outlined, and everything above it runs into the back without a line.
    front: (colour) => (
      <>
        <path d={`${AFRO_LINE}C8 14 18 4 32 4S56 14 56 34z`} fill={colour} />
        <path d={AFRO_LINE} stroke={LINE} strokeWidth={LINE_WIDTH} />
        <Crease d="M20 12A3.5 3.5 0 0 1 26 10.5M37 9A3.5 3.5 0 0 1 43 12M29 15A3 3 0 0 1 34 15" />
      </>
    ),
    flat: {
      back: (colour) => <Shape d={`${puffs(ring(32, 31, 30.5, 19, 18))}z`} fill={colour} />,
      front: (colour) => (
        <>
          <path d={`${AFRO_LOW}V20H56z`} fill={colour} />
          <path d={AFRO_LOW} stroke={LINE} strokeWidth={LINE_WIDTH} />
        </>
      ),
    },
  },
  buzz: {
    front: (colour) => (
      <>
        <path
          d="M9 32.5C9 19 18 10 32 10S55 19 55 32.5C53.8 28.5 52.5 25.5 50.5 23 45 19.5 39 18.5 32 18.5S19 19.5 13.5 23C11.5 25.5 10.2 28.5 9 32.5z"
          fill={colour}
          opacity="0.88"
        />
        <path d="M9 32.5C9 19 18 10 32 10S55 19 55 32.5" stroke={LINE} strokeWidth={LINE_WIDTH} />
        <Shine d="M18 15.5C22 13.3 26 12.5 30 12.5" by={0.25} />
      </>
    ),
  },
  none: { front: () => <Shine d="M17.5 18C20.5 15 24.5 13.3 28.5 12.9" width={2.2} by={0.4} /> },
};

/** The two layers of a style, lying flat when a hat sits on it. */
export function hairOf(id: string, colour: string, hat: boolean) {
  const style = HAIR[id] ?? HAIR.short!;
  const flat = hat ? style.flat : undefined;
  const back = flat ? flat.back : style.back;
  return { back: back?.(colour), front: (flat?.front ?? style.front)(colour), ears: !style.overEars };
}
