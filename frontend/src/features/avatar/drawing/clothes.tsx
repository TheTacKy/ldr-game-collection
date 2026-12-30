import type { ReactNode } from 'react';
import { Crease, isLight, LINE, LINE_WIDTH, Shade, Shape, Tube } from './ink';

/** The colours a person is dressed in. */
export interface Outfit {
  skin: string;
  top: string;
  topColour: string;
  bottom: string;
  bottomColour: string;
}
const NAVY = '#36506b';
const CREAM = '#fff4e2';
/** For the parts of a top that have a colour of their own. */
const against = (colour: string) => (isLight(colour) ? NAVY : CREAM);

const TORSO =
  'M23 53C26 50.5 38 50.5 41 53 43 59 44 66 44.3 73 44.3 75.5 43 76.5 41 76.5H23C21 76.5 19.7 75.5 19.7 73 20 66 21 59 23 53z';
const DRESS =
  'M23 53C26 50.5 38 50.5 41 53 42 58 42.5 61 43 64 45 70 47.5 76 49.5 81 47 84.5 17 84.5 14.5 81 16.5 76 19 70 21 64 21.5 61 22 58 23 53z';
const SKIRT = 'M20.5 70H43.5C45.5 74 47.5 78 48.5 81.5 46 84.5 18 84.5 15.5 81.5 16.5 78 18.5 74 20.5 70z';
/** The head's shadow on whatever is under it. */
const underHead = <Shade d="M22.5 54C25 50 39 50 41.5 54L42 56C36 59.5 28 59.5 22 56z" />;

const LONG_SLEEVES = new Set(['hoodie', 'stripes', 'jacket']);

/** Overalls are all one colour, so they take their legs along whatever is picked below. */
const bottomColour = ({ top, topColour, bottomColour: own }: Outfit) => (top === 'overalls' ? topColour : own);

/** Half of the drawing's numbers are for one arm. The other is the same, turned over. */
const SLEEVES = {
  short: {
    fill: 'M-6.2 52.4H-8.5C-12.5 52.6 -16 56 -17 61Q-14 63.8 -10.6 63.2L-10.2 59.5H-7.6z',
    line: 'M-8.5 52.4C-12.5 52.6 -16 56 -17 61Q-14 63.8 -10.6 63.2L-10.2 59.5',
  },
  long: {
    fill: 'M-6.2 52.4H-8.5C-13 52.6 -17 57.5 -18.7 66Q-15.2 68.8 -11.6 67.4L-10.4 60H-7.6z',
    line: 'M-8.5 52.4C-13 52.6 -17 57.5 -18.7 66Q-15.2 68.8 -11.6 67.4L-10.4 60',
  },
};
const ARM = 'M-11.5 58.5Q-13.8 63 -15 69.5';

function Arm({ part, side, outfit }: { part: string; side: 1 | -1; outfit: Outfit }) {
  const { skin, top, topColour } = outfit;
  const long = LONG_SLEEVES.has(top),
    { fill, line } = SLEEVES[long ? 'long' : 'short'];
  return (
    <g className={part}>
      <g transform={`translate(32 0) scale(${-side} 1)`}>
        {/* All outlines before all colours, so that the hand grows out of the arm. */}
        <path d={ARM} stroke={LINE} strokeWidth={4.8 + LINE_WIDTH * 2} strokeLinecap="butt" />
        <circle cx="-15.3" cy="70.8" r={3.5 + LINE_WIDTH} fill={LINE} />
        <path d={ARM} stroke={skin} strokeWidth="4.8" strokeLinecap="butt" />
        <circle cx="-15.3" cy="70.8" r="3.5" fill={skin} />
        <path d={fill} fill={top === 'overalls' ? against(topColour) : topColour} />
        {top === 'stripes' && (
          <path
            d="M-14.6 56.1L-9.6 59.3M-17 60.3L-10.6 63M-18.2 64L-11.3 66.4"
            stroke={against(topColour)}
            strokeWidth="2.2"
            strokeLinecap="butt"
          />
        )}
        {/* Open at the shoulder, where it runs into the body. */}
        <path d={line} stroke={LINE} strokeWidth={LINE_WIDTH} />
        {long && top !== 'stripes' && <Crease d="M-17.8 63.2Q-14.6 65.6 -11.3 64.6" />}
      </g>
    </g>
  );
}

export function Leg({ part, side, outfit }: { part: string; side: 1 | -1; outfit?: Outfit }) {
  const x = 32 + side * 5.3;
  const bottom = !outfit ? 'trousers' : outfit.top === 'dress' ? 'skirt' : outfit.bottom;
  const cloth = outfit ? bottomColour(outfit) : '#d9dcde',
    skin = outfit?.skin ?? cloth;
  return (
    <g className={part}>
      {bottom !== 'trousers' && <Tube d={`M${x} 74V91`} width={5} colour={skin} />}
      {bottom === 'trousers' && <Tube d={`M${x} 74V89.5`} width={7} colour={cloth} />}
      {bottom === 'shorts' && (
        <path
          d={`M${x - 4.7} 72H${x + 4.7}L${x + 5} 82.5H${x - 5}z`}
          fill={cloth}
          stroke={LINE}
          strokeWidth={LINE_WIDTH}
        />
      )}
      <path
        d={`M${x - 5.2} 96.5C${x - 6.2} 91.5 ${x - 3.5} 89 ${x} 89 ${x + 4} 89 ${x + 7} 91.7 ${x + 6.3} 96.5 ${x + 6} 98 ${x - 4.7} 98 ${x - 5.2} 96.5z`}
        fill="#fff"
        stroke={LINE}
        strokeWidth={LINE_WIDTH}
      />
      <path d={`M${x - 4.6} 95.3H${x + 5.6}`} stroke={LINE} strokeWidth="1" opacity="0.45" />
      <path d={`M${x - 0.5} 91.3L${x + 2.2} 92.3`} stroke="#e8736f" strokeWidth="1.4" />
    </g>
  );
}

const TOPS: Readonly<Record<string, (colour: string) => ReactNode>> = {
  tee: (colour) => (
    <Shape d={TORSO} fill={colour}>
      {underHead}
      <Shade d="M37 77C40 70 40 62 39 55L45 60V77z" by={0.08} />
    </Shape>
  ),
  hoodie: (colour) => (
    <>
      <Shape d={TORSO} fill={colour}>
        {underHead}
        <Shade d="M20 73.5H44.5V77H20z" by={0.1} />
      </Shape>
      <path
        d="M26 74V71C26 68.5 27.5 66.5 29 66.5H35C36.5 66.5 38 68.5 38 71V74"
        stroke={LINE}
        strokeWidth="1.3"
        opacity="0.6"
      />
    </>
  ),
  stripes: (colour) => (
    <Shape d={TORSO} fill={colour}>
      <path
        d="M22.5 59.3C28 60.8 36 60.8 41.5 59.3M21.5 65C28 66.5 36 66.5 42.5 65M20.9 70.7C28 72.2 36 72.2 43.1 70.7"
        stroke={against(colour)}
        strokeWidth="2.4"
        strokeLinecap="butt"
      />
      {underHead}
    </Shape>
  ),
  jacket: (colour) => (
    <>
      <Shape d={TORSO} fill={CREAM}>
        {underHead}
      </Shape>
      <Shape
        d="M23 53C25 51.3 27 51 28 51 28 58 28.5 68 27.5 77H22.5C20.5 77 19.5 75.5 19.6 73 20 66 21 59 23 53z"
        fill={colour}
      />
      <Shape
        d="M41 53C39 51.3 37 51 36 51 36 58 35.5 68 36.5 77H41.5C43.5 77 44.5 75.5 44.4 73 44 66 43 59 41 53z"
        fill={colour}
      />
      <Shape d="M23.5 52.5L29 51 29.5 59.5 23.8 58z" fill={colour} />
      <Shape d="M40.5 52.5L35 51 34.5 59.5 40.2 58z" fill={colour} />
      <Crease d="M22.5 70H25.5M38.5 70H41.5" by={0.6} />
    </>
  ),
  overalls: (colour) => (
    <>
      <Shape d={TORSO} fill={against(colour)}>
        {underHead}
      </Shape>
      <path d="M26 51V60M38 51V60" stroke={LINE} strokeWidth="5" strokeLinecap="butt" />
      <path d="M26 51V60M38 51V60" stroke={colour} strokeWidth="2.6" strokeLinecap="butt" />
      <Shape
        d="M24.5 59.5H39.5L40.5 67 43.9 69 44.3 73C44.3 75.5 43 76.5 41 76.5H23C21 76.5 19.7 75.5 19.7 73L20.1 69 23.5 67z"
        fill={colour}
      />
      <path
        d="M28.5 63.5H35.5V66.5C35.5 68 34 69 32 69S28.5 68 28.5 66.5z"
        stroke={LINE}
        strokeWidth="1.1"
        opacity="0.6"
      />
      <g fill="#f5d27a" stroke={LINE} strokeWidth="0.9">
        <circle cx="26.3" cy="61.3" r="1.3" />
        <circle cx="37.7" cy="61.3" r="1.3" />
      </g>
    </>
  ),
  dress: (colour) => (
    <Shape d={DRESS} fill={colour}>
      <Shade d="M43 64C45 70 47.5 76 49.5 81 47 83 43 83.5 39 83.7 41 77 41 70 39 64z" by={0.08} />
      <Crease d="M27 68C26 73 24.5 77 23 80.5M37 68C38 73 39.5 77 41 80.5" />
      <path d="M21.3 64C28 66 36 66 42.7 64" stroke={against(colour)} strokeWidth="2.2" strokeLinecap="butt" />
      {underHead}
    </Shape>
  ),
};

/** The hood lies over the shoulders, so it comes after the arms. */
const Hood = ({ colour }: { colour: string }) => (
  <>
    <Shape d="M19.5 53.5C22 48 42 48 44.5 53.5 42 58.5 36 60 32 60S22 58.5 19.5 53.5z" fill={colour}>
      <Shade d="M22.5 53C25 49 39 49 41.5 53 39 56.5 35 57.5 32 57.5S25 56.5 22.5 53z" by={0.25} />
    </Shape>
    <path d="M29 59.5V64M35 59.5V63" stroke={against(colour)} strokeWidth="1.5" />
  </>
);

const BLANK: Outfit = {
  skin: '#d9dcde',
  top: 'tee',
  topColour: '#d9dcde',
  bottom: 'trousers',
  bottomColour: '#d9dcde',
};

/** Everything between head and legs, with both arms in front. */
export function Body({ outfit = BLANK }: { outfit?: Outfit }) {
  const { top, topColour, bottom } = outfit;
  const skirt = bottom === 'skirt' && top !== 'dress',
    colour = bottomColour(outfit);
  return (
    <>
      {/* The hips cover where the legs begin, also while they swing. */}
      {!skirt && top !== 'dress' && <path d="M22.4 70H41.6L42 78H22z" fill={colour} />}
      {skirt && (
        <Shape d={SKIRT} fill={colour}>
          <Crease d="M26 77L24.5 82.5M32 77V83.5M38 77L39.5 82.5" />
        </Shape>
      )}
      {(TOPS[top] ?? TOPS.tee!)(topColour)}
      <Arm part="arm far" side={1} outfit={outfit} />
      <Arm part="arm near" side={-1} outfit={outfit} />
      {top === 'hoodie' && <Hood colour={topColour} />}
    </>
  );
}
