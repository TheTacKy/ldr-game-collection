export const NOTE_MAX = 300;

/** A note, tidied but with its line breaks, or null when it's empty or too long. */
export function readNote(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const note = input
    .replace(/\r\n?|[\u2028\u2029]/g, '\n')
    .replace(/(?:(?!\n)[\s\p{Cc}])+/gu, ' ')
    // Broken characters, and hidden ones that turn the writing around.
    .replace(/[\p{Cs}\u202A-\u202E\u2066-\u2069]/gu, '')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return note && [...note].length <= NOTE_MAX ? note : null;
}
