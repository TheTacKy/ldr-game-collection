import type { CardsState } from './QuestionCards';

/** What the other person may know before a note is left: that there is something to wait for, and nothing it says. */
export const writingMessage = (phase: CardsState['phase'], sent: boolean, draft: string) => ({
  type: 'writing',
  on: phase === 'over' && !sent && !!draft.trim(),
});

export const unsentNote = (sent: boolean, draft: string) => !sent && !!draft.trim();

/** What to ask before going back, or null when no note would be lost. */
export function askBefore(theirName: string, mine: boolean, theirs: boolean) {
  if (mine && theirs)
    return {
      title: 'You’re both still writing. Go back anyway?',
      text: 'You’ll both go back, and both notes will be lost.',
    };
  if (mine)
    return {
      title: 'Go back without your note?',
      text: `You haven’t left your note to ${theirName} yet. It’ll be lost.`,
    };
  if (theirs)
    return {
      title: `${theirName} is still writing you a note. Go back anyway?`,
      text: 'You’ll both go back, and their note will be lost.',
    };
  return null;
}
