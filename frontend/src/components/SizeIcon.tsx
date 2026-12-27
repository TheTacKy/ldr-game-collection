import type { ReactNode } from 'react';
import type { RoomSize } from '../lib/room';

const Person = ({ x }: { x: number }) => (
  <g transform={`translate(${x} 2)`}>
    <circle cx="0" cy="8" r="4" />
    <path d="M-7 22c0-5 3-7.5 7-7.5s7 2.5 7 7.5" />
  </g>
);
const DRAWINGS: Record<RoomSize, ReactNode> = {
  1: (
    <>
      <path d="M10 8h7l2.5-4h9L31 8h7a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2Z" />
      <circle cx="24" cy="16" r="5" />
    </>
  ),
  2: (
    <>
      <Person x={15} />
      <Person x={33} />
    </>
  ),
  '2+': (
    <>
      <Person x={9} />
      <Person x={27} />
      <path d="M42 11v10M37 16h10" />
    </>
  ),
};
export const SizeIcon = ({ size }: { size: RoomSize }) => (
  <svg viewBox="0 0 48 29" aria-hidden="true">
    {DRAWINGS[size]}
  </svg>
);
