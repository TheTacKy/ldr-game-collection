/** One card. A picture can be drawn for its id later on, in the website, without changing anything here. */
export interface Face {
  id: string;
  name: string;
}
/** Two cards that belong together, whether they’re the same or not. */
export interface Pair {
  id: string;
  faces: readonly [Face, Face];
}

/** The same card twice. */
export function twins(id: string, name: string): Pair {
  const face = { id, name };
  return { id, faces: [face, face] };
}
/** Two different cards. Each may only go with the other, whatever else is on the board. */
export const partners = (a: [id: string, name: string], b: [id: string, name: string]): Pair => ({
  id: `${a[0]}+${b[0]}`,
  faces: [
    { id: a[0], name: a[1] },
    { id: b[0], name: b[1] },
  ],
});
