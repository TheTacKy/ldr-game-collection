import type { ReactNode } from 'react';
import { LINE } from './ink';

/** Darker than the outline, so eyes and mouths show on every skin. */
const INK = '#24161d';
const LEFT = 22.5;
const RIGHT = 41.5;
const EYE_Y = 35;

const Eye = ({ x }: { x: number }) => (
  <g>
    <ellipse cx={x} cy={EYE_Y} rx="4.1" ry="5.2" fill={INK} />
    <ellipse cx={x} cy={EYE_Y + 2.6} rx="2.5" ry="1.7" fill="#8a5a4a" opacity="0.75" />
    <circle cx={x - 1.3} cy={EYE_Y - 1.9} r="1.65" fill="#fff" />
    <circle cx={x + 1.6} cy={EYE_Y + 1.3} r="0.8" fill="#fff" />
  </g>
);
const Line = ({ d }: { d: string }) => <path d={d} stroke={INK} strokeWidth="1.8" />;
/** They blink together, so they are one group. */
const Eyes = ({ children }: { children?: ReactNode }) => (
  <g className="eyes">
    {children ?? (
      <>
        <Eye x={LEFT} />
        <Eye x={RIGHT} />
      </>
    )}
  </g>
);
const Cheeks = ({ by = 0.42 }: { by?: number }) => (
  <g fill="#f0665f" opacity={by}>
    <ellipse cx="16" cy="42" rx="3.9" ry="2.5" />
    <ellipse cx="48" cy="42" rx="3.9" ry="2.5" />
  </g>
);
const Brows = ({ d = 'M19.8 27.8C21.3 26.7 23.3 26.5 24.8 27M39.2 27C40.7 26.5 42.7 26.7 44.2 27.8' }) => (
  <path d={d} stroke={LINE} strokeWidth="1.3" opacity="0.7" />
);
const Smile = () => <Line d="M28.5 41.5C29.8 44.3 34.2 44.3 35.5 41.5" />;

export const FACES: Readonly<Record<string, ReactNode>> = {
  smile: (
    <>
      <Cheeks />
      <Brows />
      <Eyes />
      <Smile />
    </>
  ),
  grin: (
    <>
      <Cheeks />
      <Brows />
      <Eyes />
      <path d="M26.5 40.2C30 41 34 41 37.5 40.2 37.5 45.5 35 48 32 48S26.5 45.5 26.5 40.2z" fill="#7c2f3a" />
      <path d="M28.5 45.9C30.5 44.3 33.5 44.3 35.5 45.9 34.5 47.3 33.4 48 32 48S29.5 47.3 28.5 45.9z" fill="#f08a86" />
      <path d="M27.2 40.5C30.5 41.2 33.5 41.2 36.8 40.5L36.5 42.3H27.5z" fill="#fff" />
      <path
        d="M26.5 40.2C30 41 34 41 37.5 40.2 37.5 45.5 35 48 32 48S26.5 45.5 26.5 40.2z"
        stroke={INK}
        strokeWidth="1.5"
      />
    </>
  ),
  wink: (
    <>
      <Cheeks />
      <Brows d="M19.8 27.8C21.3 26.7 23.3 26.5 24.8 27M39 28.3C40.5 27.8 42.5 28 44 29" />
      <Eyes>
        <Eye x={LEFT} />
      </Eyes>
      <Line d="M37.8 36.2C39.5 33.5 43.5 33.5 45.2 36.2" />
      <path
        d="M28.5 41.3H35.5C35.5 44.5 34 46 32 46S28.5 44.5 28.5 41.3z"
        fill="#e8736f"
        stroke={INK}
        strokeWidth="1.5"
      />
    </>
  ),
  sleepy: (
    <>
      <Cheeks />
      <Line d="M18.8 35.2C20.5 38 24.5 38 26.2 35.2M37.8 35.2C39.5 38 43.5 38 45.2 35.2" />
      <path d="M19.5 36.7L18.3 38M44.5 36.7L45.7 38" stroke={INK} strokeWidth="1.3" />
      <ellipse cx="32" cy="43" rx="1.9" ry="2.2" fill="#7c2f3a" stroke={INK} strokeWidth="1.3" />
    </>
  ),
  freckles: (
    <>
      <Cheeks by={0.32} />
      <Brows />
      <Eyes />
      <g fill="#6e3420" opacity="0.7">
        {[
          [14, 41.3],
          [17, 40.7],
          [15.7, 43.5],
          [18.7, 43],
          [50, 41.3],
          [47, 40.7],
          [48.3, 43.5],
          [45.3, 43],
        ].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="0.75" />
        ))}
      </g>
      <Smile />
    </>
  ),
  shy: (
    <>
      <Cheeks by={0.62} />
      <path
        d="M14.2 43L15.2 41M16.7 43L17.7 41M46.3 43L47.3 41M48.8 43L49.8 41"
        stroke="#b8393f"
        strokeWidth="1"
        opacity="0.75"
      />
      <Brows d="M19.5 28.5C21 27 23 26.3 25 26.5M39 26.5C41 26.3 43 27 44.5 28.5" />
      <Eyes>
        {[LEFT, RIGHT].map((x) => (
          <g key={x}>
            <ellipse cx={x} cy={EYE_Y} rx="4.1" ry="4.8" fill={INK} />
            <circle cx={x + 1.1} cy={EYE_Y - 1.9} r="1.5" fill="#fff" />
            <ellipse cx={x} cy={EYE_Y + 2} rx="2.3" ry="1.6" fill="#c98a78" />
          </g>
        ))}
      </Eyes>
      <Line d="M28.6 42C29.6 43.8 31.4 43.8 32 42.2 32.6 43.8 34.4 43.8 35.4 42" />
    </>
  ),
};
