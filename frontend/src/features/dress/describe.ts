import { OPTIONS, type Look, type Option, type Part } from '../avatar/look';
import { nameOfExtra } from './extras';

const nameOf = (part: Part, id: string) =>
  ((OPTIONS[part] as readonly Option[]).find((option) => option.id === id)?.name ?? '').toLowerCase();

/** A look in words, for people who can't see the drawing and for telling two avatars apart. */
export function describe({ hair, hairColour, top, topColour, extras, ownFace }: Look): string {
  const head = ownFace
    ? 'your own face'
    : hair === 'none'
      ? 'no hair'
      : hair === 'buzz'
        ? `${nameOf('hairColour', hairColour)} buzz cut`
        : `${nameOf('hair', hair)} ${nameOf('hairColour', hairColour)} hair`;
  const words = [head, `${nameOf('topColour', topColour)} ${nameOf('top', top)}`];
  const text = [...words, ...extras.map(({ id }) => nameOfExtra(id).toLowerCase())].join(', ');
  return text[0]!.toUpperCase() + text.slice(1);
}
