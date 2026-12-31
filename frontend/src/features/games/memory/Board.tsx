import { useState, type KeyboardEvent } from 'react';
import { Sides } from './Card';
import { move } from './move';
import type { MemoryState } from './state';

interface Props {
  state: MemoryState;
  me: string;
  /** Whose a pair is: “you”, or their name. */
  nameOf: (id: string) => string;
  seatOf: (id: string) => number;
  onPick: (card: number) => void;
  /** Says you've had your look at two wrong cards. */
  onSeen: () => void;
}

/** The cards on the table. Tab goes to the board, and the arrow keys move around it. */
export function Board({ state, me, nameOf, seatOf, onPick, onSeen }: Props) {
  const { phase, cards, up, last, turn, way, mine, seen, hinted } = state;
  const [at, setAt] = useState(0);
  const keeping = phase === 'keep';
  const looking = up.length === 2 && !seen.includes(me);
  const onKeyDown = (e: KeyboardEvent<HTMLOListElement>) => {
    // A key held down on the second card mustn't go on to put both back.
    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) return e.preventDefault();
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const board = e.currentTarget;
    const columns = getComputedStyle(board).gridTemplateColumns.split(' ').length;
    const next = move(at, e.key, columns, cards.length);
    if (next === null) return;
    e.preventDefault();
    board.querySelectorAll('button')[next]?.focus();
  };
  return (
    <ol
      className="memory-board"
      data-count={cards.length}
      onKeyDown={onKeyDown}
      // A click anywhere will do, but not the second half of the double click that turned the card.
      onClick={(e) => looking && e.detail < 2 && onSeen()}
    >
      {cards.map(({ face, by }, i) => {
        const can = keeping || (turn === me && !face && up.length < 2);
        const found = by && (way === 'together' ? ', found' : `, found by ${nameOf(by)}`);
        return (
          <li key={i}>
            <button
              type="button"
              className="memory-card"
              tabIndex={i === at ? 0 : -1}
              data-up={!!face || undefined}
              data-found={(!!by && !keeping) || undefined}
              data-new={(phase === 'play' && last.includes(i)) || undefined}
              data-hinted={hinted.includes(i) || undefined}
              aria-label={`Card ${i + 1}, ${face ? face.name : 'face down'}${found || ''}${
                hinted.includes(i) ? ', lit by a hint' : ''
              }`}
              aria-pressed={keeping ? mine === i : undefined}
              // Not `disabled`, so that keyboard focus stays where it is between turns.
              aria-disabled={!can}
              onFocus={() => setAt(i)}
              // Nor here, or the double click that puts two wrong cards back would turn one for the next go.
              onClick={(e) => can && e.detail < 2 && onPick(i)}
            >
              <Sides face={face} />
              {by && way === 'turns' && <span className="memory-mark" data-seat={seatOf(by)} />}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
