export type Filter = 'none' | 'mono' | 'warm' | 'vintage' | 'pastel';
export const FILTERS: readonly { id: Filter; name: string }[] = [
  { id: 'none', name: 'None' },
  { id: 'mono', name: 'Black and white' },
  { id: 'warm', name: 'Warm' },
  { id: 'vintage', name: 'Vintage' },
  { id: 'pastel', name: 'Pastel' },
];

interface Recipe {
  /** How much of the colour stays, where 0 is grey. */
  colour: number;
  /** After that, each of red, green and blue is multiplied, and then lifted. */
  times: readonly [number, number, number];
  plus: readonly [number, number, number];
}
const RECIPES: Record<Exclude<Filter, 'none'>, Recipe> = {
  mono: { colour: 0, times: [1, 1, 1], plus: [0, 0, 0] },
  warm: { colour: 1, times: [1.1, 1.02, 0.84], plus: [0, 0, 0] },
  vintage: { colour: 0.4, times: [0.88, 0.84, 0.74], plus: [26, 22, 24] },
  pastel: { colour: 0.7, times: [0.78, 0.78, 0.78], plus: [57, 57, 57] },
};

/** Changes a photo's pixels in place. Not every browser can do this while it draws. */
export function applyFilter(pixels: Uint8ClampedArray, filter: Filter) {
  if (filter === 'none') return;
  const { colour, times, plus } = RECIPES[filter];
  for (let i = 0; i < pixels.length; i += 4) {
    const grey = (0.299 * pixels[i]! + 0.587 * pixels[i + 1]! + 0.114 * pixels[i + 2]!) * (1 - colour);
    for (let c = 0; c < 3; c++) pixels[i + c] = (pixels[i + c]! * colour + grey) * times[c]! + plus[c]!;
  }
}
