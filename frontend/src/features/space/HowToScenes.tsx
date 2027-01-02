import type { CSSProperties, ReactNode } from 'react';
import { STARTERS, type Look } from '../avatar/look';
import { Avatar } from '../avatar/people';
import type { Point } from '../room/room';
import { dotsAlong } from './path';

/** How much larger than their drawing people are, and where their feet are in it. */
const SIZE = 1.4;
const FEET = { x: 32, y: 94 };
const YOU = STARTERS.short!,
  THEM = STARTERS.curls!;

const Scene = ({ name, children }: { name: string; children: ReactNode }) => (
  <svg className={`how-to-scene is-${name}`} viewBox="0 0 560 320" aria-hidden="true">
    {children}
  </svg>
);

const Person = ({ at, look, left, walking }: { at: Point; look: Look; left?: boolean; walking?: boolean }) => (
  <g transform={`translate(${at.x - FEET.x * SIZE} ${at.y - FEET.y * SIZE}) scale(${SIZE})`}>
    <svg className="how-to-person" width="64" height="100">
      <Avatar look={look} left={left} walking={walking} />
    </svg>
  </g>
);

/** Somebody who follows their dots from one place to the other. The dots go as they pass, like on the floor. */
function Walk({ from, to, look }: { from: Point; to: Point; look: Look }) {
  const dots = dotsAlong({ from, to });
  const away = { '--away-x': `${from.x - to.x}px`, '--away-y': `${from.y - to.y}px` } as CSSProperties;
  return (
    <>
      <g className="how-to-trail">
        {dots.map(({ x, y }, i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={i === dots.length - 1 ? 9 : 6}
            style={{ '--at': (x - from.x) / (to.x - from.x) } as CSSProperties}
          />
        ))}
      </g>
      <g className="how-to-walker" style={away}>
        <Person at={to} look={look} left={to.x < from.x} walking />
      </g>
    </>
  );
}

/** A mouse pointer, with a ring that says it has just clicked. */
const Click = ({ x, y }: Point) => (
  <g transform={`translate(${x} ${y})`}>
    <circle className="how-to-ring" r="21" />
    <path className="how-to-pointer" d="M0 0V39L9 30.5 15 44.5 22.5 41.3 16.5 27.5H29z" />
  </g>
);

/** A game as it looks on the floor, with a small board so that it reads as one at a glance. */
const Game = ({ x, y, stands }: Point & { stands: number[] }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect className="how-to-game" width="300" height="236" rx="12" />
    {stands.map((stand) => (
      <g key={stand} className="how-to-stand" transform={`translate(${stand - x} 196)`}>
        <ellipse className="how-to-stand-edge" cy="6" rx="39" ry="14" />
        <ellipse rx="39" ry="14" />
      </g>
    ))}
    <g transform="translate(18 18)">
      <rect width="58" height="46" rx="6" fill="#2c4a63" />
      {Array.from({ length: 12 }, (_, i) => (
        <circle key={i} cx={10 + (i % 4) * 12.7} cy={10 + Math.floor(i / 4) * 13} r="4.6" fill={DISCS[i]} />
      ))}
    </g>
    <text x="90" y="49">
      Four in a row
    </text>
  </g>
);
const [HOLE, GOLD, WHITE] = ['#4b6579', '#f0b429', '#fff'];
const DISCS = [HOLE, HOLE, HOLE, GOLD, HOLE, WHITE, GOLD, WHITE, WHITE, GOLD, WHITE, GOLD];

const ClickToWalk = () => (
  <Scene name="anywhere">
    <Walk from={{ x: 100, y: 262 }} to={{ x: 420, y: 206 }} look={YOU} />
    <Click x={420} y={206} />
  </Scene>
);

const ClickAGame = () => (
  <Scene name="game">
    <Game x={228} y={42} stands={[352, 436]} />
    <Walk from={{ x: 92, y: 282 }} to={{ x: 352, y: 238 }} look={YOU} />
    <g className="how-to-waiting" transform="translate(0 -20)">
      <path d="M402 134h56a14 14 0 0 1 14 14v16a14 14 0 0 1-14 14h-40l-16 12 2-12a14 14 0 0 1-14-14v-16a14 14 0 0 1 12-14z" />
      {[413, 431, 449].map((x) => (
        <circle key={x} cx={x} cy="156" r="4.5" />
      ))}
    </g>
    <Click x={478} y={176} />
  </Scene>
);

const StandTogether = () => (
  <Scene name="together">
    <g className="how-to-count">
      {[3, 2, 1].map((n, i) => (
        <text key={n} x={210 + i * 70} y="62">
          {n}
        </text>
      ))}
    </g>
    <Game x={130} y={76} stands={[220, 340]} />
    <Person at={{ x: 220, y: 272 }} look={YOU} />
    <Walk from={{ x: 510, y: 300 }} to={{ x: 340, y: 272 }} look={THEM} />
  </Scene>
);

/** One for each page. */
export const SCENES = [ClickToWalk, ClickAGame, StandTogether];
