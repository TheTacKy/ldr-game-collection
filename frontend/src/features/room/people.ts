import type { Person } from './room';

/** What to call someone. Nobody has to type a name. */
export function nameOf(person: Person, people: readonly Person[], me: string): string {
  if (person.id === me) return 'You';
  if (person.host) return 'Host';
  const friends = people.filter((p) => !p.host && p.id !== me);
  return friends.length > 1 ? `Friend ${friends.indexOf(person) + 1}` : 'Friend';
}
