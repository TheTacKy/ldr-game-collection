import type { ReactNode } from 'react';

export const AVATARS = [
  { id: 'bear', name: 'Bear' },
  { id: 'cat', name: 'Cat' },
  { id: 'fox', name: 'Fox' },
  { id: 'rabbit', name: 'Rabbit' },
] as const;

const Eyes = ({ y }: { y: number }) => (
  <g fill="var(--ink)" stroke="none">
    <circle cx="24" cy={y} r="2.6" />
    <circle cx="40" cy={y} r="2.6" />
  </g>
);
const nose = (y: number) => <path d={`M29 ${y}h6l-3 3.5z`} fill="var(--ink)" />;

/** Told apart by their ears and faces alone, never by colour. */
const HEADS: Record<string, ReactNode> = {
  bear: (
    <>
      <circle cx="15" cy="18" r="8.5" fill="#9aa1a5" />
      <circle cx="49" cy="18" r="8.5" fill="#9aa1a5" />
      <circle cx="32" cy="35" r="23" fill="#9aa1a5" />
      <ellipse cx="32" cy="43" rx="11" ry="8.5" fill="#fff" />
      <Eyes y={32} />
      {nose(39)}
    </>
  ),
  cat: (
    <>
      <path d="M11 34V8l14 9h14L53 8v26c0 13-9 23-21 23S11 47 11 34z" fill="#dfe3e4" />
      <Eyes y={33} />
      {nose(40)}
      <path d="M4 37l11 2M4 46l11-2M60 37l-11 2M60 46l-11-2" />
    </>
  ),
  fox: (
    <>
      <path d="M5 6l17 13h20L59 6l-3 26-24 27L8 32z" fill="#7d858a" />
      <path d="M9 34l15 4 8 9 8-9 15-4-23 25z" fill="#fff" />
      <Eyes y={31} />
      <path d="M28 53h8l-4 5z" fill="var(--ink)" />
    </>
  ),
  rabbit: (
    <>
      <path d="M21 32C13 18 14 3 20 3s10 13 9 27M43 32c8-14 7-29 1-29S34 16 35 30" fill="#fff" />
      <circle cx="32" cy="43" r="18" fill="#fff" />
      <Eyes y={40} />
      {nose(46)}
      <path d="M29 53v5h6v-5M32 53v5" fill="#fff" />
    </>
  ),
};

/** Always shown beside a name, so it says nothing by itself. */
export const Avatar = ({ id }: { id: string }) => (
  <svg className="avatar" viewBox="0 0 64 64" aria-hidden="true">
    <g stroke="var(--ink)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none">
      {HEADS[id]}
    </g>
  </svg>
);
