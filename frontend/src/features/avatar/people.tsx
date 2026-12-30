import { useState, type CSSProperties } from 'react';
import { Body, Leg, type Outfit } from './drawing/clothes';
import { Extras, wearsHat } from './drawing/extras';
import { FACES } from './drawing/faces';
import { hairOf } from './drawing/hair';
import { LINE, LINE_WIDTH, Shade, Shape } from './drawing/ink';
import { colourOf, type Look } from './look';
import { useStride } from './useStride';

export { EXTRA_BOXES, type ExtraBox } from './drawing/extras';

const HEAD = 'M32 10C46 10 55 19 55 32.5 55 45.5 45 52.5 32 52.5S9 45.5 9 32.5C9 19 18 10 32 10z';
/** Where their own cut-out head goes. Its width and height keep the shape of the picture. */
const OWN_HEAD = { x: 10.5, y: -3, width: 43, height: 56.8 };

interface Props {
  /** Nothing yet, before they have picked: a plain body with an empty outline for a head. */
  look?: Look;
  /** Their own cut-out face, worn when the look says so. */
  face?: string;
  walking?: boolean;
  /** Which way they look. */
  left?: boolean;
  /** Never breathes or blinks, for pages with many small people. */
  still?: boolean;
}

const DrawnHead = ({ skin, face, hair }: { skin: string; face: string; hair: ReturnType<typeof hairOf> }) => (
  <>
    {hair.ears && (
      <g fill={skin} stroke={LINE} strokeWidth={LINE_WIDTH}>
        <circle cx="9.5" cy="36" r="4" />
        <circle cx="54.5" cy="36" r="4" />
      </g>
    )}
    <Shape d={HEAD} fill={skin}>
      <Shade d="M14 45C20 50 44 50 50 45 46 50 39 52.5 32 52.5S18 50 14 45z" by={0.08} />
    </Shape>
    <g className="features">
      <path d="M31 38.5Q32 39.3 33 38.5" stroke={LINE} strokeWidth="1.1" opacity="0.45" />
      {FACES[face] ?? FACES.smile}
    </g>
    {hair.front}
  </>
);

/** A small person with a big head. Always shown beside a name, so it says nothing by itself. */
export function Avatar({ look, face, walking = false, left, still }: Props) {
  const stride = useStride(walking);
  // Everybody blinks and breathes in their own time.
  const [own] = useState(() => ({ '--pace': 0.85 + Math.random() * 0.3, '--start': -Math.random() }) as CSSProperties);
  const skin = (look && colourOf('skin', look.skin)) ?? '#e9b48f';
  const outfit: Outfit | undefined = look && {
    skin,
    top: look.top,
    topColour: colourOf('topColour', look.topColour) ?? '#5b7fa8',
    bottom: look.bottom,
    bottomColour: colourOf('bottomColour', look.bottomColour) ?? '#38414d',
  };
  const photo = look?.ownFace ? face : undefined,
    drawn = look && !look.ownFace;
  const hair = drawn
    ? hairOf(look.hair, colourOf('hairColour', look.hairColour) ?? '#4a2f22', wearsHat(look.extras))
    : undefined;
  const names = ['avatar', stride, left && 'is-left', still && 'is-still'].filter(Boolean).join(' ');
  return (
    <svg className={names} style={own} viewBox="0 0 64 100" aria-hidden="true">
      <g className="turn" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <Leg part="leg far" side={1} outfit={outfit} />
        <Leg part="leg near" side={-1} outfit={outfit} />
        <g className="upper">
          {hair && <g className="head">{hair.back}</g>}
          <Body outfit={outfit} />
          {drawn && hair && (
            <g className="head">
              <DrawnHead skin={skin} face={look.face} hair={hair} />
              <Extras worn={look.extras} look />
            </g>
          )}
          {look && photo && (
            // Never mirrored with the body: a face looks wrong the other way round, and what sits on it would slide off.
            <g className="head">
              <g className="unturned">
                <image className="own-face" href={photo} {...OWN_HEAD} />
                <Extras worn={look.extras} />
              </g>
            </g>
          )}
          {!drawn && !photo && (
            <path
              d={HEAD}
              fill="#fff"
              fillOpacity="0.5"
              stroke={LINE}
              strokeWidth={LINE_WIDTH}
              strokeDasharray="4.5 4"
            />
          )}
        </g>
      </g>
    </svg>
  );
}
