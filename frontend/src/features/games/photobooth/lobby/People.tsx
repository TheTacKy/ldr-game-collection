import type { LinkState } from '../../../connection/peer';
import { nameOf } from '../../../room/people';
import type { Person } from '../../../room/room';

interface Props {
  people: readonly Person[];
  me: string;
  links: Record<string, LinkState>;
  onRemove?: (id: string) => void;
}

function statusOf({ id, here, ready }: Person, me: string, links: Props['links']) {
  if (!here) return 'Away';
  if (id !== me && links[id] === 'failed') return 'Can’t connect';
  if (id !== me && links[id] !== 'connected') return 'Connecting…';
  return ready ? 'Ready' : 'Not ready';
}

/** Who is here, and who everybody is waiting for. */
export function People({ people, me, links, onRemove }: Props) {
  return (
    <ul className="people" aria-label="In the room" aria-live="polite">
      {people.map((person) => {
        const name = nameOf(person, me),
          status = statusOf(person, me, links);
        return (
          <li key={person.id} data-ready={status === 'Ready' || undefined}>
            <span>{name}</span>
            <span>{status}</span>
            {onRemove && person.id !== me && (
              <button
                type="button"
                className="text-button"
                aria-label={`Remove ${name}`}
                onClick={() => onRemove(person.id)}
              >
                Remove
              </button>
            )}
          </li>
        );
      })}
      {people.length < 2 && (
        <li>
          <span>Waiting…</span>
          <span>Not here yet</span>
        </li>
      )}
    </ul>
  );
}
