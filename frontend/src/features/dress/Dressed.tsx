import type { Look } from '../avatar/look';
import { Avatar } from '../avatar/people';
import { useFaceUrl } from '../avatar/useFaceUrl';

interface Props {
  look: Look;
  picture?: Blob | null;
  walking?: boolean;
  still?: boolean;
}

/** An avatar with the picture of the face it wears, if it wears one. */
export function Dressed({ look, picture, ...how }: Props) {
  return <Avatar look={look} face={useFaceUrl(look.ownFace ? picture : null)} {...how} />;
}
