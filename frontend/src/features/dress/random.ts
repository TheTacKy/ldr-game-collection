import { EXTRA_LIMITS, OPTIONS, type Look, type Option, type Part } from '../avatar/look';
import { normalPlace } from './extras';

/** Somebody new, made by chance. Whether they wear their own face stays as it was. */
export function randomLook({ ownFace }: Look, random: () => number = Math.random): Look {
  const one = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)]!;
  const { extra, ...parts } = OPTIONS;
  const picked = Object.fromEntries(
    Object.entries(parts).map(([part, options]) => [part, one(options as readonly Option[]).id]),
  ) as Record<Part, string>;
  const left = extra.map((option) => option.id as string);
  // Often nothing at all, or the plain ones would hardly ever come up.
  const count = one([0, 0, 1, 1, 2, EXTRA_LIMITS.count]);
  const extras = Array.from({ length: count }, () => {
    const id = one(left);
    left.splice(left.indexOf(id), 1);
    return { id, ...normalPlace(id, ownFace) };
  });
  return { ...picked, extras, ownFace };
}
