import { useRef, type MouseEvent } from 'react';
import { useDialog } from '../../../shared/lib/useDialog';
import type { SavedCard } from './saved';

interface Props {
  cards: SavedCard[];
  onRemove: (text: string) => void;
  onClose: () => void;
}

/** The cards somebody has given a heart, on this device only. */
export function SavedCards({ cards, onRemove, onClose }: Props) {
  const ref = useDialog();
  const done = useRef<HTMLButtonElement>(null);
  const remove = (e: MouseEvent, text: string) => {
    // The button is about to go, so the focus moves on to the next one.
    const row = e.currentTarget.closest('li'),
      near = row?.nextElementSibling ?? row?.previousElementSibling;
    (near?.querySelector('button') ?? done.current)?.focus();
    onRemove(text);
  };
  return (
    <dialog ref={ref} className="account saved-cards" aria-labelledby="saved-title" onCancel={onClose}>
      <h2 id="saved-title">Saved cards</h2>
      {cards.length ? (
        <ul>
          {cards.map(({ text, pack }) => (
            <li key={text}>
              <div>
                <p className="game-note">{pack}</p>
                <p>{text}</p>
              </div>
              <button
                type="button"
                className="button small"
                aria-label={`Remove “${text}”`}
                onClick={(e) => remove(e, text)}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p>Press the heart on an open card, and it’s saved here on this device.</p>
      )}
      <button ref={done} type="button" className="button primary" onClick={onClose}>
        Done
      </button>
    </dialog>
  );
}
