import type { ReactNode } from 'react';

/** Drawn stand-ins for the example strip until there is a real one to show. */
const INK = '#1c1e20';
type Eyes = 'open' | 'happy' | 'wink' | 'wide';
type Mouth = 'smile' | 'grin' | 'ooh' | 'tongue';

function Face({ eyes, mouth }: { eyes: Eyes; mouth: Mouth }) {
  const arc = (x: number) => <path d={`M${x - 5} 0q5-7 10 0`} />;
  const dot = (x: number, r = 2.6) => <circle cx={x} cy="-1" r={r} fill={INK} stroke="none" />;
  return (
    <g fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      {eyes === 'open' && (
        <>
          {dot(-11)}
          {dot(11)}
        </>
      )}
      {eyes === 'wide' && (
        <>
          {dot(-11, 3.6)}
          {dot(11, 3.6)}
          <path d="M-17-13q6-5 11-2M6-15q6-3 11 2" />
        </>
      )}
      {eyes === 'happy' && (
        <>
          {arc(-11)}
          {arc(11)}
        </>
      )}
      {eyes === 'wink' && (
        <>
          {dot(-11)}
          {arc(11)}
        </>
      )}
      {mouth === 'smile' && <path d="M-9 14q9 9 18 0" />}
      {mouth === 'grin' && <path d="M-11 12h22q-2 14-11 14t-11-14z" fill="#fff" />}
      {mouth === 'ooh' && <ellipse cy="18" rx="5" ry="7" fill={INK} />}
      {mouth === 'tongue' && (
        <>
          <path d="M-5 17v7q5 7 10 0v-7z" fill="#f0776c" />
          <path d="M-10 14q10 6 20 0" />
        </>
      )}
    </g>
  );
}

interface PersonProps {
  x: number;
  y: number;
  tilt?: number;
  eyes: Eyes;
  mouth: Mouth;
}
const outline = { stroke: INK, strokeWidth: 3, strokeLinejoin: 'round' as const };

function Ari({ x, y, tilt = 0, eyes, mouth }: PersonProps) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-66 150C-68 78-44 62-15 54h30c29 8 53 24 51 96z" fill="#2f6f5e" {...outline} />
      <path d="M-13 24v32q13 11 26 0V24z" fill="#a8683f" {...outline} />
      <g transform={`rotate(${tilt} 0 34)`}>
        <ellipse rx="31" ry="36" fill="#b97748" {...outline} />
        <path
          d="M-32 2c-9-18-3-40 12-44 9-8 32-7 40 3 13 5 19 24 12 41-4-9-6-14-12-19-15 5-29 4-39-2-6 5-10 12-13 21z"
          fill={INK}
        />
        <Face eyes={eyes} mouth={mouth} />
      </g>
    </g>
  );
}
function Bo({ x, y, tilt = 0, eyes, mouth }: PersonProps) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g transform={`rotate(${tilt} 0 34)`}>
        <path d="M-41 58C-49 6-44-46 0-46S49 6 41 58z" fill="#8c3b1f" {...outline} />
      </g>
      <path d="M-62 150C-64 82-40 64-15 56h30c25 8 49 26 47 94z" fill="#fff" {...outline} />
      <path d="M-58 104q58 12 116 0M-61 126q61 12 122 0" fill="none" stroke="#2456a6" strokeWidth="6" />
      <path d="M-12 24v33q12 10 24 0V24z" fill="#eab595" {...outline} />
      <g transform={`rotate(${tilt} 0 34)`}>
        <ellipse rx="30" ry="35" fill="#f4c6a8" {...outline} />
        <path
          d="M-32-2c-4-26 10-40 32-40s36 14 32 40c-8-6-13-13-15-21-10 10-28 16-49 21z"
          fill="#8c3b1f"
          {...outline}
        />
        <Face eyes={eyes} mouth={mouth} />
      </g>
    </g>
  );
}

const scene = (colour: string, people: ReactNode) => (
  <svg viewBox="0 0 200 200" aria-hidden="true">
    <path fill={colour} d="M0 0h200v200H0z" />
    {people}
  </svg>
);

export const EXAMPLE_SLOTS = [
  scene(
    '#cdd3d5',
    <>
      <Ari x={70} y={92} eyes="open" mouth="smile" />
      <Bo x={136} y={104} eyes="happy" mouth="smile" />
    </>,
  ),
  scene(
    '#c4bdb2',
    <>
      <Bo x={62} y={100} tilt={-9} eyes="wide" mouth="ooh" />
      <Ari x={136} y={88} tilt={8} eyes="wink" mouth="grin" />
    </>,
  ),
  scene(
    '#8c979e',
    <>
      <Ari x={74} y={108} tilt={12} eyes="happy" mouth="tongue" />
      <Bo x={132} y={92} tilt={-10} eyes="wink" mouth="tongue" />
    </>,
  ),
  scene(
    '#e2e4e4',
    <>
      <Bo x={72} y={98} tilt={9} eyes="happy" mouth="grin" />
      <Ari x={130} y={94} tilt={-9} eyes="happy" mouth="grin" />
    </>,
  ),
];
