import type { CSSProperties } from 'react';
import { PICTURES } from './pictures';
import type { Face } from './state';
import { useFlip } from './useFlip';

/** About how wide a word is, in ordinary letters. */
const widthOf = (word: string) =>
  [...word].reduce(
    (sum, letter) =>
      sum + (/[fijlrt.,!’]/.test(letter) ? 0.65 : /[mwMW]/.test(letter) ? 1.3 : /[A-Z]/.test(letter) ? 1.15 : 1),
    0,
  );

/** Both sides of a card on the board, which turns over as its face comes and goes. */
export function Sides({ face }: { face: Face | null }) {
  const held = useFlip(face);
  return (
    <span className="memory-flip">
      <span className="memory-back" />
      <span className="memory-front">{held && <CardFace face={held} />}</span>
    </span>
  );
}

/** What's on a card: its name, under a picture if there is one for it. */
export function CardFace({ face: { id, name } }: { face: Face }) {
  const picture = Object.hasOwn(PICTURES, id) && PICTURES[id];
  // The widest word decides how big the name can be.
  const widest = Math.max(...name.split(/[\s-]/).map(widthOf));
  return (
    <span className="memory-face" data-picture={!!picture || undefined}>
      {picture && (
        <svg className="memory-picture" viewBox="0 0 100 100" aria-hidden="true">
          {picture}
        </svg>
      )}
      <span className="memory-name" style={{ '--widest': widest } as CSSProperties}>
        {name}
      </span>
    </span>
  );
}
