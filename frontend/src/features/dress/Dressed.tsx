import type { Look } from '../avatar/look';
import { Avatar } from '../avatar/people';
import { useFaceUrl } from '../avatar/useFaceUrl';

/** An avatar with the picture of the face it wears, if it wears one. */
export function Dressed({ look, picture, walking }: { look: Look; picture?: Blob | null; walking?: boolean }) {
  return <Avatar look={look} face={useFaceUrl(look.ownFace ? picture : null)} walking={walking} />;
}
