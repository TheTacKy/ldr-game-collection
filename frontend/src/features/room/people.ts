import type { Person } from './room';

/** What to call someone. Two people may share a name, so your own is marked. */
export const nameOf = ({ id, name }: Person, me: string) => (id === me ? `${name} (you)` : name);
