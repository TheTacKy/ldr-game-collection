/** Everyday packs are what Mix is made of. Personal ones need a yes from both. */
export type PackKind = 'everyday' | 'personal';

/** A themed set of things to play with. The items are secret: only the rest may be sent before a game deals them. */
export interface Pack<Item = string> {
  id: string;
  name: string;
  /** What's in it, in a few words. */
  about: string;
  kind: PackKind;
  items: readonly Item[];
}

/** What tells an item apart, and what an account remembers having seen. Changing it makes the item new again. */
export const keyOf = (item: string | { id: string }) => (typeof item === 'string' ? item : item.id);
