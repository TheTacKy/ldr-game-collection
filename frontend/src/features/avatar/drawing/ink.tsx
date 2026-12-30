import type { ReactNode } from 'react';

/** Every outline is this warm dark line, softer than the page's black. Fixed, as the clothes and skins are. */
export const LINE = '#452f3a';
export const LINE_WIDTH = 1.6;

/** Whether dark marks show better on this colour than light ones. */
export function isLight(hex: string): boolean {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 190;
}

/** A filled shape with the outline around it. Anything inside it lies between the two. */
export const Shape = ({ d, fill, children }: { d: string; fill: string; children?: ReactNode }) => (
  <>
    <path d={d} fill={fill} />
    {children}
    <path d={d} stroke={LINE} strokeWidth={LINE_WIDTH} />
  </>
);
/** Shadow and shine work over any colour, so nothing needs a second one. */
export const Shade = ({ d, by = 0.12 }: { d: string; by?: number }) => <path d={d} fill="#2a1030" opacity={by} />;
export const Shine = ({ d, width = 1.6, by = 0.35 }: { d: string; width?: number; by?: number }) => (
  <path d={d} stroke="#fff" strokeWidth={width} opacity={by} />
);
/** A thin line inside a shape, such as a strand of hair or a fold. */
export const Crease = ({ d, by = 0.4 }: { d: string; by?: number }) => (
  <path d={d} stroke={LINE} strokeWidth="1.1" opacity={by} />
);

/** An outlined tube, for arms and legs. */
export const Tube = ({ d, width, colour }: { d: string; width: number; colour: string }) => (
  <>
    <path d={d} stroke={LINE} strokeWidth={width + LINE_WIDTH * 2} />
    <path d={d} stroke={colour} strokeWidth={width} />
  </>
);
