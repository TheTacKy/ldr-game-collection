import type { ReactNode } from 'react';
import type { Extra } from '../look';
import { Crease, LINE, LINE_WIDTH, Shade, Shape, Shine } from './ink';

/** Around an extra at its normal place and size, in the units of the drawing. It turns and grows about the middle. */
export interface ExtraBox {
  x: number;
  y: number;
  width: number;
  height: number;
}
export const EXTRA_BOXES: Readonly<Record<string, ExtraBox>> = {
  glasses: { x: 13, y: 27, width: 38, height: 16 },
  cap: { x: 4, y: 0, width: 56, height: 30 },
  beanie: { x: 3, y: -6, width: 58, height: 33 },
  flower: { x: 41, y: 6, width: 17, height: 17 },
  headphones: { x: 0, y: 0, width: 64, height: 45 },
};

const petal = (turn: number) => (
  <ellipse key={turn} cx="49.5" cy="10.2" rx="3.3" ry="3.9" transform={`rotate(${turn} 49.5 14.5)`} />
);

const EXTRAS: Readonly<Record<string, ReactNode>> = {
  glasses: (
    <>
      <g fill="#fff" fillOpacity="0.18" stroke={LINE} strokeWidth="1.9">
        <circle cx="22.5" cy="35" r="7.2" />
        <circle cx="41.5" cy="35" r="7.2" />
      </g>
      <path
        d="M29.7 34C31 32.7 33 32.7 34.3 34M15.3 33.5L13.5 32.5M48.7 33.5L50.5 32.5"
        stroke={LINE}
        strokeWidth="1.9"
      />
      <Shine d="M18.3 33.5C18.8 31.8 20 30.7 21.5 30.3M37.3 33.5C37.8 31.8 39 30.7 40.5 30.3" width={1.3} by={0.8} />
    </>
  ),
  cap: (
    <>
      <Shape d="M5.5 23C4.5 9 15 1.5 32 1.5S59.5 9 58.5 23z" fill="#e0574c">
        <Shade d="M50 23C51 13 46 5 40 2 53 4 60 12 58.5 23z" />
        <Crease d="M32 2V18M20 20C19.5 12 23 6 27.5 3M44 20C44.5 12 41 6 36.5 3" />
        <Shine d="M12 14C14 10 17 7.5 20.5 6" width={2} />
      </Shape>
      <circle cx="32" cy="1.8" r="1.7" fill="#e0574c" stroke={LINE} strokeWidth="1.3" />
      <Shape
        d="M5 23.5C12 16.5 52 16.5 59 23.5 60.5 27 57.5 29.5 53 28.5 40 25 24 25 11 28.5 6.5 29.5 3.5 27 5 23.5z"
        fill="#c9443c"
      >
        <Shine d="M14 22.5C22 20 32 19.5 40 20.3" by={0.3} />
      </Shape>
    </>
  ),
  beanie: (
    <>
      <circle cx="32" cy="-0.5" r="4.5" fill="#fff4e2" stroke={LINE} strokeWidth={LINE_WIDTH} />
      <Shape d="M6 21C6 8 16 2.5 32 2.5S58 8 58 21z" fill="#3d8a96">
        <Shine d="M13 13C15 9.5 18.5 7.5 22 6.5" width={2} />
        <Crease d="M22 17C22 11 24.5 6.5 28 4M42 17C42 11 39.5 6.5 36 4M32 17V4" />
      </Shape>
      <Shape d="M8.5 16.5H55.5A4.9 4.9 0 0 1 55.5 26.3H8.5A4.9 4.9 0 0 1 8.5 16.5z" fill="#6cb6bf">
        <Crease
          d="M12 18.5V24.3M18 18.5V24.3M24 18.5V24.3M30 18.5V24.3M36 18.5V24.3M42 18.5V24.3M48 18.5V24.3M53.5 18.5V24.3"
          by={0.35}
        />
      </Shape>
    </>
  ),
  flower: (
    <>
      <g fill="#fff4f6" stroke={LINE} strokeWidth="1.5">
        {[0, 72, 144, 216, 288].map(petal)}
      </g>
      <g fill="#fff4f6">{[0, 72, 144, 216, 288].map(petal)}</g>
      <circle cx="49.5" cy="14.5" r="2.9" fill="#f0b63c" stroke={LINE} strokeWidth="1.2" />
    </>
  ),
  headphones: (
    <>
      <path d="M6.5 31C2 -5 62 -5 57.5 31" stroke={LINE} strokeWidth="6.8" />
      <path d="M6.5 31C2 -5 62 -5 57.5 31" stroke="#f3e6cf" strokeWidth="3.3" />
      <Shape d="M5 26.5H8.5A3 3 0 0 1 11.5 29.5V40.5A3 3 0 0 1 8.5 43.5H7A6 8.5 0 0 1 5 26.5z" fill="#8a5bb0">
        <Shine d="M5 31C4.3 33.5 4.3 36 5 38.5" />
      </Shape>
      <Shape d="M59 26.5H55.5A3 3 0 0 0 52.5 29.5V40.5A3 3 0 0 0 55.5 43.5H57A6 8.5 0 0 0 59 26.5z" fill="#8a5bb0" />
    </>
  ),
};

const HATS = new Set(['cap', 'beanie']);
/** Whether somebody has a hat on their head, rather than one moved somewhere else. */
export const wearsHat = (extras: readonly Extra[]) =>
  extras.some(
    ({ id, x, y, size, tilt }) =>
      HATS.has(id) && Math.abs(x) < 7 && Math.abs(y) < 7 && size > 0.85 && size < 1.5 && Math.abs(tilt) < 25,
  );

/** Moves an extra from its normal place to where it was put. */
export function moved({ id, x, y, size, tilt }: Extra): string {
  const box = EXTRA_BOXES[id]!,
    cx = box.x + box.width / 2,
    cy = box.y + box.height / 2;
  return `translate(${cx + x} ${cy + y}) rotate(${tilt}) scale(${size}) translate(${-cx} ${-cy})`;
}

/** In the order they were put on, the latest on top. On a drawn face, glasses `look` along with the eyes. */
export const Extras = ({ worn, look }: { worn: readonly Extra[]; look?: boolean }) =>
  worn
    .filter(({ id }) => id in EXTRA_BOXES)
    .map((extra) => (
      <g key={extra.id} className={look && extra.id === 'glasses' ? 'features' : undefined}>
        <g data-extra={extra.id} transform={moved(extra)}>
          {EXTRAS[extra.id]}
        </g>
      </g>
    ));
