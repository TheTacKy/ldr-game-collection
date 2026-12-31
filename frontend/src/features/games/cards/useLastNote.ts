import { useCallback, useEffect, useState } from 'react';
import { useLeaveWarning } from '../../../shared/lib/leaveWarning';
import type { SharedRoom } from '../../room/useRoom';
import { askBefore, unsentNote, writingMessage } from './lastNote';
import type { CardsState } from './QuestionCards';

/** The note being written here, and the question before going back would lose it, or theirs. */
export function useLastNote(
  state: CardsState | null,
  { play, connection }: SharedRoom,
  theirName: string,
  onLeave: () => void,
) {
  /** Kept outside the form, so that it's still there if the other person keeps going for a moment. */
  const [draft, setDraft] = useState('');
  const [asking, setAsking] = useState(false);
  const { phase = 'choose', turn = 0, noteSent = false, theirWriting = false } = state ?? {};
  const { type, on } = writingMessage(phase, noteSent, draft);
  // Again on every final page and after a lost connection, because the server forgets it then.
  useEffect(() => {
    if (phase === 'over') play({ type, on });
  }, [type, on, phase, turn, connection, play]);

  const unsent = unsentNote(noteSent, draft);
  useLeaveWarning(unsent);
  const question = askBefore(theirName, unsent, theirWriting);
  const nothingToAsk = !question;
  // Otherwise it would come back by itself with the next note.
  useEffect(() => {
    if (nothingToAsk) setAsking(false);
  }, [nothingToAsk]);
  const stay = useCallback(() => setAsking(false), []);
  const leave = () => (question ? setAsking(true) : onLeave());
  return { draft, setDraft, question, asking, leave, stay };
}
