export interface Layout {
  id: string;
  across: number;
  down: number;
  slots: number;
  photos: number;
  name: string;
  spoken: string;
}

/** Two more photos than slots, so there is always something to choose between. */
const SPARE = 2;

function layout(across: number, down: number, name = `${across} × ${down}`): Layout {
  const slots = across * down;
  return {
    id: `${across}x${down}`,
    across,
    down,
    slots,
    photos: slots + SPARE,
    name,
    spoken: `${name === `${across} × ${down}` ? '' : `${name}: `}${across} across, ${down} down`,
  };
}

export const LAYOUTS: readonly Layout[] = [
  layout(1, 4, 'Classic strip'),
  layout(1, 1, 'Single shot'),
  layout(1, 2),
  layout(1, 3),
  layout(2, 1),
  layout(3, 1),
  layout(2, 2),
  layout(2, 3),
  layout(3, 2),
  layout(3, 3),
];
export const CLASSIC = LAYOUTS[0]!;
export const layoutOf = (id: string) => LAYOUTS.find((l) => l.id === id) ?? CLASSIC;

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'];
export const inWords = (n: number) => WORDS[n] ?? String(n);
