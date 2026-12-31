/** Some prompts are about whoever is guessing, and have `{them}` where their name goes. */
export const named = (prompt: string, guesser: string) => prompt.split('{them}').join(guesser);

/** What the guesser has been told. `guesser` is their name, for the performer, who may want to know that too. */
export function clueLine(pack: string, hint: { words: number; letter: string } | null, guesser: string | null) {
  const from = `${guesser ? `${guesser} knows it’s` : 'It’s'} from “${pack}”`;
  return hint
    ? `${from} · Hint: ${hint.words} ${hint.words === 1 ? 'word' : 'words'}, starting with ${hint.letter}`
    : from;
}

/** What one go is called, as in “your minute”. */
export const span = (seconds: number) => (seconds === 60 ? 'minute' : `${seconds} seconds`);

/** How many each got the other to guess, where they have a go on the clock each. */
export function scoreLine(scores: Record<string, number>, me: string, theirName: string, seconds = 60) {
  const theirs = Object.keys(scores).find((id) => id !== me);
  return `Your ${span(seconds)}: ${scores[me] ?? 0} · ${theirName}’s ${span(seconds)}: ${(theirs && scores[theirs]) || 0}`;
}
/** About the thing that was to be guessed, so that it doesn't read as being about whoever performed it. */
export const outcome = (got: boolean) => (got ? 'guessed' : 'not guessed');
