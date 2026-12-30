import type { Look } from '../avatar/look';
import { Avatar } from '../avatar/people';

/** A close look at the head, or at the clothes, for a small button. */
export const Part = ({ look, of = 'head' }: { look: Look; of?: 'head' | 'clothes' }) => (
  <span className={`close-up is-${of}`}>
    <Avatar look={look} still />
  </span>
);
