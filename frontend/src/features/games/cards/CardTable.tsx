import { useState } from 'react';
import type { Card, CardsState } from './QuestionCards';

interface Props {
  state: CardsState;
  mine: boolean;
  theirName: string;
  say: (type: string, pick?: number) => void;
}

/** The two cards to pick from, or the ones they kept. Both see them, and only one person can pick. */
export function CardTable({ state: { cards, kept, canUnskip }, mine, theirName, say }: Props) {
  const [pile, setPile] = useState(false);
  const faces = (list: Card[], type: string) =>
    list.map(({ text, pack, wild }, i) => {
      const face = (
        <>
          <span className={wild ? 'card-pack is-wild' : 'card-pack'}>{pack}</span>
          <strong>{text}</strong>
        </>
      );
      return mine ? (
        <button key={text} type="button" className="card-face" onClick={() => say(type, i)}>
          {face}
        </button>
      ) : (
        <div key={text} className="card-face">
          {face}
        </div>
      );
    });
  return (
    <>
      <p className="game-note">
        {mine
          ? pile
            ? 'Bring one back, and answer it first.'
            : 'Pick a card and answer it first. The other one stays on the table.'
          : `${theirName} picks one and answers it first. After that, it’s your pick.`}
      </p>
      <div className={pile ? 'card-pile' : 'card-table'}>{pile ? faces(kept, 'bring') : faces(cards, 'take')}</div>
      <div className="actions">
        {kept.length > 0 && (
          <button type="button" className="button" onClick={() => setPile(!pile)}>
            {pile ? 'Back to the table' : `Kept for later (${kept.length})`}
          </button>
        )}
        {mine && !pile && (
          <button type="button" className="button" onClick={() => say('skip')}>
            Two new cards
          </button>
        )}
        {canUnskip && !pile && (
          <button type="button" className="button" onClick={() => say('unskip')}>
            Undo skip
          </button>
        )}
        <button type="button" className="button" onClick={() => say('change')}>
          Change packs
        </button>
        <button type="button" className="button" onClick={() => say('last')}>
          One last card
        </button>
      </div>
    </>
  );
}
