import { useEffect, type ReactNode } from 'react';
import { keyTaken } from '../../../shared/lib/keys';
import type { MemoryState } from './state';

interface Props {
  state: MemoryState;
  me: string;
  theirName: string;
  onHint: () => void;
  onSeen: () => void;
}

/** A button here goes once it's pressed, so the keyboard is handed back to the board. */
const thenBoard = (press: () => void) => () => {
  press();
  document.querySelector<HTMLElement>('.memory-board [tabindex="0"]')?.focus();
};

type Press = Pick<KeyboardEvent, 'key' | 'repeat' | 'ctrlKey' | 'altKey' | 'metaKey' | 'target'>;

/** Not from a card or button, which these keys press anyway. */
export const saysSeen = (e: Press) =>
  (e.key === ' ' || e.key === 'Enter') &&
  !(e.repeat || e.ctrlKey || e.altKey || e.metaKey || keyTaken(e.key, e.target));

/** Under the board: the hint, or the way to say you've had your look at two wrong cards. */
export function Foot({ state: { cards, up, turn, seen, hints, hinted }, me, theirName, onHint, onSeen }: Props) {
  const looking = up.length === 2 && !seen.includes(me);
  useEffect(() => {
    if (!looking) return;
    const onKey = (e: KeyboardEvent) => {
      if (!saysSeen(e)) return;
      e.preventDefault();
      onSeen();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [looking, onSeen]);

  const down = cards.filter((c) => !c.face && !c.by).length;
  const button = (words: string, press: () => void): ReactNode => (
    <button type="button" className="button small" onClick={thenBoard(press)}>
      {words}
    </button>
  );
  return (
    <div className="memory-foot">
      {looking && (
        <>
          <span className="game-note">Click the board or press Space</span>
          {button('Got it', onSeen)}
        </>
      )}
      {up.length === 2 && !looking && <p className="game-note">Waiting for {theirName} to look…</p>}
      {up.length === 1 && turn === me && !!hints[me] && down > 1 && button('Hint', onHint)}
      {hinted.length > 0 && <p className="game-note">One of the lit cards goes with it.</p>}
    </div>
  );
}
