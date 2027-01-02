import type { CSSProperties, ReactNode } from 'react';
import type { SharedRoom } from '../../room/useRoom';
import { widths } from '../start/widths';
import './packs.css';

/** Which packs they play with, as the server tells this person. */
export interface ChoiceState {
  packs: { id: string; name: string; about: string; kind: 'everyday' | 'extra' | 'personal' }[];
  ticked: string[];
  /** Sent back when starting, so that nobody starts packs they haven't seen. */
  picked: string;
}
interface Props {
  choice: ChoiceState;
  play: SharedRoom['play'];
  /** Whatever else this game lets people choose. */
  children?: ReactNode;
}
const MIX = { id: 'mix', name: 'Mix', about: 'A bit of everything' };

/** Both can tick packs, and see each other's ticks, except for the personal ones. */
export function PackPicker({ choice: { packs, ticked }, play, children }: Props) {
  const of = (kind: string) => packs.filter((p) => p.kind === kind);
  const group = (title: string, items: { id: string; name: string; about: string }[], note?: string) =>
    items.length > 0 && (
      <section className="packs-group" aria-label={title}>
        <h2>
          {title}
          {note && <span className="game-note"> {note}</span>}
        </h2>
        <div className="packs-list">
          {items.map(({ id, name, about }, i) => {
            const on = ticked.includes(id);
            return (
              <button
                key={id}
                type="button"
                className="pack"
                aria-pressed={on}
                style={{ '--wide': widths(items.length, items[0] === MIX)[i] } as CSSProperties}
                onClick={() => play({ type: 'pack', id, on: !on })}
              >
                <strong>{name}</strong>
                <span>{about}</span>
              </button>
            );
          })}
        </div>
      </section>
    );
  const everyday = of('everyday');
  return (
    <div className="packs">
      {children}
      {packs.length > 1 && (
        <>
          {group('Pick as many as you like', everyday.length > 1 ? [MIX, ...everyday] : everyday)}
          {group('Add something', of('extra'))}
          {group('Just for you two', of('personal'), 'These only join in once you’ve both ticked them.')}
        </>
      )}
    </div>
  );
}
