import type { LinkState } from '../../../connection/peer';
import { nameOf } from '../../../room/people';
import type { Person } from '../../../room/room';

interface Props {
  people: readonly Person[];
  /** Who is ready. */
  ready: readonly string[];
  me: string;
  links: Record<string, LinkState>;
}

function statusOf({ id, here, camera }: Person, { ready, me, links }: Props) {
  if (!here) return 'Away';
  if (id !== me && links[id] === 'failed') return 'Can’t connect';
  if (!camera) return 'Camera off';
  if (id !== me && links[id] !== 'connected') return 'Connecting…';
  return ready.includes(id) ? 'Ready' : 'Not ready';
}

/** Who is ready, and who everybody is waiting for. */
export function People(props: Props) {
  return (
    <ul className="people" aria-label="In the photobooth" aria-live="polite">
      {props.people.map((person) => {
        const status = statusOf(person, props);
        return (
          <li key={person.id} data-ready={status === 'Ready' || undefined}>
            <span>{nameOf(person, props.me)}</span>
            <span>{status}</span>
          </li>
        );
      })}
    </ul>
  );
}
