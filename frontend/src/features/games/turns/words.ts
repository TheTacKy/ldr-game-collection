/** Some prompts are about whoever is guessing, and have `{them}` where their name goes. */
export const named = (prompt: string, guesser: string) => prompt.split('{them}').join(guesser);

/** What the guesser has been told. `guesser` is their name, for the performer, who may want to know that too. */
export function clueLine(pack: string, hint: { words: number; letter: string } | null, guesser: string | null) {
  const from = `${guesser ? `${guesser} knows it’s` : 'It’s'} from “${pack}”`;
  return hint
    ? `${from} · Hint: ${hint.words} ${hint.words === 1 ? 'word' : 'words'}, starting with ${hint.letter}`
    : from;
}

/** How many each got the other to guess, where they have a minute each. */
export function scoreLine(scores: Record<string, number>, me: string, theirName: string) {
  const theirs = Object.keys(scores).find((id) => id !== me);
  return `Your minute: ${scores[me] ?? 0} · ${theirName}’s minute: ${(theirs && scores[theirs]) || 0}`;
}
