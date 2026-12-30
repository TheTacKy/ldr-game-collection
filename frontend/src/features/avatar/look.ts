/** One thing to pick. Colours show as swatches, the rest as small drawings. */
export interface Option {
  id: string;
  name: string;
  colour?: string;
}

const CLOTH: readonly Option[] = [
  { id: 'blue', name: 'Blue', colour: '#3f78c4' },
  { id: 'coral', name: 'Coral', colour: '#e2604f' },
  { id: 'yellow', name: 'Yellow', colour: '#f0b63c' },
  { id: 'green', name: 'Green', colour: '#4fa07c' },
  { id: 'purple', name: 'Purple', colour: '#8a5bb0' },
  { id: 'pink', name: 'Pink', colour: '#e58fb0' },
  { id: 'cream', name: 'Cream', colour: '#f3e6cf' },
  { id: 'navy', name: 'Navy', colour: '#36506b' },
  { id: 'black', name: 'Black', colour: '#3a3a44' },
];

/** Everything about a drawn person that can be picked. The room server knows the same ids. */
export const OPTIONS = {
  skin: [
    { id: 'porcelain', name: 'Porcelain', colour: '#f9dcc8' },
    { id: 'fair', name: 'Fair', colour: '#f3cba8' },
    { id: 'peach', name: 'Peach', colour: '#e9b48f' },
    { id: 'honey', name: 'Honey', colour: '#d99c74' },
    { id: 'tan', name: 'Tan', colour: '#bf8258' },
    { id: 'brown', name: 'Brown', colour: '#a86d48' },
    { id: 'deep', name: 'Deep', colour: '#8d5a3b' },
    { id: 'ebony', name: 'Ebony', colour: '#704734' },
  ],
  hair: [
    { id: 'short', name: 'Short' },
    { id: 'fringe', name: 'Fringe' },
    { id: 'bob', name: 'Bob' },
    { id: 'long', name: 'Long' },
    { id: 'bun', name: 'Bun' },
    { id: 'ponytail', name: 'Ponytail' },
    { id: 'curls', name: 'Curls' },
    { id: 'afro', name: 'Afro' },
    { id: 'buzz', name: 'Buzz cut' },
    { id: 'none', name: 'No hair' },
  ],
  hairColour: [
    { id: 'black', name: 'Black', colour: '#2b1d18' },
    { id: 'brown', name: 'Brown', colour: '#4a2f22' },
    { id: 'chestnut', name: 'Chestnut', colour: '#8c4a24' },
    { id: 'ginger', name: 'Ginger', colour: '#c8662e' },
    { id: 'blonde', name: 'Blonde', colour: '#dcae5a' },
    { id: 'grey', name: 'Grey', colour: '#a9adb3' },
    { id: 'pink', name: 'Pink', colour: '#e58fb0' },
    { id: 'blue', name: 'Blue', colour: '#5a86c9' },
  ],
  face: [
    { id: 'smile', name: 'Smile' },
    { id: 'grin', name: 'Big grin' },
    { id: 'wink', name: 'Wink' },
    { id: 'sleepy', name: 'Sleepy' },
    { id: 'freckles', name: 'Freckles' },
    { id: 'shy', name: 'Shy' },
  ],
  top: [
    { id: 'tee', name: 'T-shirt' },
    { id: 'hoodie', name: 'Hoodie' },
    { id: 'stripes', name: 'Striped jumper' },
    { id: 'jacket', name: 'Jacket' },
    { id: 'overalls', name: 'Overalls' },
    { id: 'dress', name: 'Dress' },
  ],
  topColour: CLOTH,
  bottom: [
    { id: 'trousers', name: 'Trousers' },
    { id: 'shorts', name: 'Shorts' },
    { id: 'skirt', name: 'Skirt' },
  ],
  bottomColour: CLOTH,
  extra: [
    { id: 'glasses', name: 'Glasses' },
    { id: 'cap', name: 'Cap' },
    { id: 'beanie', name: 'Beanie' },
    { id: 'flower', name: 'Flower' },
    { id: 'headphones', name: 'Headphones' },
  ],
} as const satisfies Record<string, readonly Option[]>;

export type Kind = keyof typeof OPTIONS;
/** The parts that somebody has exactly one of. */
export type Part = Exclude<Kind, 'extra'>;

/** Something worn. Its place is measured from where it normally sits, in the units of the drawing (64 by 100). */
export interface Extra {
  id: string;
  x: number;
  y: number;
  /** 1 is its normal size. */
  size: number;
  /** In degrees, clockwise. */
  tilt: number;
}
export const EXTRA_LIMITS = { count: 3, x: 40, y: 60, size: [0.5, 2], tilt: 180 } as const;

/** What somebody looks like. With `ownFace`, their own cut-out head replaces the drawn hair and face. */
export type Look = Record<Part, string> & { extras: readonly Extra[]; ownFace: boolean };

const worn = (id: string): Extra => ({ id, x: 0, y: 0, size: 1, tilt: 0 });
const person = (
  skin: string,
  hair: string,
  hairColour: string,
  topColour: string,
  bottomColour: string,
  ...extras: string[]
): Look => ({
  ...{ skin, hair, hairColour, face: 'smile', top: 'tee', topColour },
  ...{ bottom: 'trousers', bottomColour, extras: extras.map(worn), ownFace: false },
});

/** The two everybody has, in the same plain clothes. New people start as the first, and new avatars from it. */
export const BASICS: readonly [Look, Look] = [
  person('peach', 'short', 'brown', 'cream', 'navy'),
  person('peach', 'bob', 'brown', 'cream', 'navy'),
];

/** The first avatars, under the ids that older accounts remember. */
export const STARTERS: Readonly<Record<string, Look>> = {
  short: person('peach', 'short', 'brown', 'blue', 'navy'),
  bun: person('fair', 'bun', 'chestnut', 'coral', 'purple'),
  curls: person('deep', 'curls', 'black', 'yellow', 'navy'),
  long: person('honey', 'long', 'black', 'green', 'black'),
  cap: person('brown', 'short', 'black', 'purple', 'navy', 'cap'),
  beanie: person('porcelain', 'short', 'blonde', 'yellow', 'navy', 'beanie'),
};

export const colourOf = (part: Part, id: string): string | undefined =>
  (OPTIONS[part] as readonly Option[]).find((option) => option.id === id)?.colour;

/** Turns the short name that rooms still pass around into a look. */
export const lookOf = (avatar: string): Look | undefined =>
  avatar === 'face' ? { ...BASICS[0], ownFace: true } : STARTERS[avatar];
