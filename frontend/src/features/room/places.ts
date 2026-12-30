import type { Person, Point } from './room';

/** A straight walk to a game that somebody clicked. */
export interface Path {
  from: Point;
  to: Point;
}
/** Where somebody is, and the walk they are on. */
export interface Place extends Point {
  path: Path | null;
  /** Of their connection. A new one has forgotten the walk. */
  session: number;
}
export type Places = Readonly<Record<string, Place>>;

const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y;

/** After a step. Each one says where the walk leads, so somebody who only just joined sees it too, and never an old one. */
export function stepped(now: Places, { id, x, y, to }: Point & { id: string; to?: Point }): Places {
  const was = now[id];
  const path = was?.path ?? null;
  const next = to
    ? path && same(path.to, to)
      ? path
      : { from: was ? { x: was.x, y: was.y } : { x, y }, to }
    : // The last step of a walk has nowhere left to go. Its last dots go as they are reached.
      path && same(path.to, { x, y })
      ? path
      : null;
  return { ...now, [id]: { x, y, path: next, session: was?.session ?? 0 } };
}

/** After news of the whole room, which can arrive in the middle of a walk. */
export function settled(now: Places, people: readonly Pick<Person, 'id' | 'here' | 'session' | 'place'>[]): Places {
  return Object.fromEntries(
    people.map(({ id, here, session, place }) => {
      const was = now[id];
      const kept = was && here && was.session === session && same(was, place);
      return [id, kept ? was : { ...place, path: null, session }];
    }),
  );
}
