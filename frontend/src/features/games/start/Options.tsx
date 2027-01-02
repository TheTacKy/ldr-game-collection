import type { CSSProperties } from 'react';
import { widths } from './widths';
import '../packs/packs.css';

interface Props<Id> {
  title: string;
  items: readonly { id: Id; name: string; about?: string }[];
  now: Id;
  onPick: (id: Id) => void;
}

/** Squares to pick one of. Both people see the same, and either can change it. */
export function Options<Id extends string | number>({ title, items, now, onPick }: Props<Id>) {
  const wide = widths(items.length);
  return (
    <section className="packs-group" role="group" aria-label={title}>
      <h2>{title}</h2>
      <div className="packs-list">
        {items.map(({ id, name, about }, i) => (
          <button
            key={id}
            type="button"
            className="pack"
            data-one
            aria-pressed={id === now}
            style={{ '--wide': wide[i] } as CSSProperties}
            onClick={() => onPick(id)}
          >
            <strong>{name}</strong>
            {about && <span>{about}</span>}
          </button>
        ))}
      </div>
    </section>
  );
}
