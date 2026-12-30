/** What the website offers for each part. Its own list has the names and drawings, and a test there compares the two. */
const CLOTH = ['blue', 'coral', 'yellow', 'green', 'purple', 'pink', 'cream', 'navy', 'black'];
export const PARTS = {
  skin: ['porcelain', 'fair', 'peach', 'honey', 'tan', 'brown', 'deep', 'ebony'],
  hair: ['short', 'fringe', 'bob', 'long', 'bun', 'ponytail', 'curls', 'afro', 'buzz', 'none'],
  hairColour: ['black', 'brown', 'chestnut', 'ginger', 'blonde', 'grey', 'pink', 'blue'],
  face: ['smile', 'grin', 'wink', 'sleepy', 'freckles', 'shy'],
  top: ['tee', 'hoodie', 'stripes', 'jacket', 'overalls', 'dress'],
  topColour: CLOTH,
  bottom: ['trousers', 'shorts', 'skirt'],
  bottomColour: CLOTH,
} as const satisfies Record<string, readonly string[]>;
export const EXTRAS: readonly string[] = ['glasses', 'cap', 'beanie', 'flower', 'headphones'];
export const EXTRA_LIMITS = { count: 3, x: 40, y: 60, size: [0.5, 2], tilt: 180 } as const;

export type Part = keyof typeof PARTS;
/** Something worn, and how far it was moved from its normal place. */
export interface Extra {
  id: string;
  x: number;
  y: number;
  size: number;
  tilt: number;
}
/** With `ownFace` they wear a cut-out of their own face, which goes straight to the other person and never through a room. */
export type Look = Record<Part, string> & { extras: readonly Extra[]; ownFace: boolean };

const starter = (
  skin: string,
  hair: string,
  hairColour: string,
  topColour: string,
  bottomColour: string,
  extra = '',
) => ({
  ...{ skin, hair, hairColour, face: 'smile', top: 'tee', topColour, bottom: 'trousers', bottomColour },
  extras: extra ? [{ id: extra, x: 0, y: 0, size: 1, tilt: 0 }] : [],
  ownFace: false,
});
/** The first avatars, by the names that older accounts remember. */
export const STARTERS: Readonly<Record<string, Look>> = {
  short: starter('peach', 'short', 'brown', 'blue', 'navy'),
  bun: starter('fair', 'bun', 'chestnut', 'coral', 'purple'),
  curls: starter('deep', 'curls', 'black', 'yellow', 'navy'),
  long: starter('honey', 'long', 'black', 'green', 'black'),
  cap: starter('brown', 'short', 'black', 'purple', 'navy', 'cap'),
  beanie: starter('porcelain', 'short', 'blonde', 'yellow', 'navy', 'beanie'),
};
