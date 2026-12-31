/** A card somebody wants to remember. It stays on their own device. */
export interface SavedCard {
  text: string;
  pack: string;
}
export const MOST_SAVED = 200;
const KEY = 'ldr-saved-cards';
/** For browsers that refuse to store anything, until the page closes. */
let unstored: SavedCard[] = [];

const isCard = (value: unknown): value is SavedCard => {
  const { text, pack } = (value ?? {}) as Partial<SavedCard>;
  return typeof text === 'string' && typeof pack === 'string';
};

/** The newest first. */
export function loadSaved(): SavedCard[] {
  let stored: string | null;
  try {
    stored = localStorage.getItem(KEY);
  } catch {
    return unstored;
  }
  try {
    const list: unknown = JSON.parse(stored ?? '[]');
    return Array.isArray(list)
      ? list
          .filter(isCard)
          .slice(0, MOST_SAVED)
          .map(({ text, pack }) => ({ text, pack }))
      : [];
  } catch {
    return [];
  }
}
function store(list: SavedCard[]) {
  unstored = list.slice(0, MOST_SAVED);
  try {
    localStorage.setItem(KEY, JSON.stringify(unstored));
  } catch {
    // They still have it on this page.
  }
  return unstored;
}
const without = (text: string) => loadSaved().filter((card) => card.text !== text);

/** Each gives back the list as it is from then on. */
export const saveCard = ({ text, pack }: SavedCard) => store([{ text, pack }, ...without(text)]);
export const removeCard = (text: string) => store(without(text));
