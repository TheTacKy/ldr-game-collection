import { Problem } from '../../shared/lib/api';
import { BASIC, type SavedAvatar } from '../closet/closet';
import type { Face } from '../closet/useCloset';

/** The one they picked, or else the one from last time, or else the first basic one. */
export const pickedFrom = (all: readonly SavedAvatar[], ...ids: (string | null)[]): SavedAvatar =>
  ids.map((id) => all.find((avatar) => avatar.id === id)).find((avatar) => !!avatar) ?? BASIC[0]!;

/** The picture an avatar needs, or null for a drawn one. Throws a Problem when it can't be worn here. */
export function pictureFor({ look, face }: SavedAvatar, faces: readonly Pick<Face, 'id' | 'picture'>[]): Blob | null {
  if (!look.ownFace) return null;
  const saved = faces.find(({ id }) => id === face);
  if (saved?.picture) return saved.picture;
  throw new Problem(
    saved
      ? 'That avatar’s face is still loading. Try again in a moment.'
      : 'That avatar’s face isn’t in this browser. Edit it to use another face, or pick another avatar.',
  );
}
