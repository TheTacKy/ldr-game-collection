import type { SharedRoom } from '../../room/useRoom';

/** Whether photos can reach everybody else in the room right now. */
export const isLinked = ({ news, links, me }: Pick<SharedRoom, 'news' | 'links' | 'me'>) =>
  !!news && news.people.every((p) => p.id === me || (p.here && links[p.id] === 'connected'));
