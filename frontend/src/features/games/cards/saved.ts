/** A card somebody wants to remember. It stays on their own device. */
export interface SavedCard {
  text: string;
  pack: string;
}
export const MOST_SAVED = 200;
const KEY = 'ldr-saved-cards';
/** The whole list, while the browser refuses to store it. It lasts until the page closes. */
let unstored: SavedCard[] | null = null;

const isCard = (value: unknown): value is SavedCard => {
  const { text, pack } = (value ?? {}) as Partial<SavedCard>;
  return typeof text === 'string' && typeof pack === 'string';
};

/** The newest first. */
export function loadSaved(): SavedCard[] {
  if (unstored) return unstored;
  let stored: string | null;
  try {
    stored = localStorage.getItem(KEY);
  } catch {
    return [];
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
  const kept = list.slice(0, MOST_SAVED);
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
    unstored = null;
  } catch {
    unstored = kept;
  }
  return kept;
}
const without = (text: string) => loadSaved().filter((card) => card.text !== text);

/** Each gives back the list as it is from then on. */
export const saveCard = ({ text, pack }: SavedCard) => store([{ text, pack }, ...without(text)]);
export const removeCard = (text: string) => store(without(text));
