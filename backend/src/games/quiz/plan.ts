import { shuffled } from '../game.js';
import type { Group } from './question.js';

/** How many questions, and how many of those are about both or need typing. The rest are taps. */
const SIZES = {
  quick: { total: 6, likely: 2, write: 0 },
  usual: { total: 10, likely: 2, write: 4 },
  long: { total: 16, likely: 4, write: 6 },
};
export type Length = keyof typeof SIZES;
export const LENGTHS = Object.keys(SIZES) as Length[];

export interface Slot {
  group: Group;
  /** Who it's about, or null for both. */
  subject: string | null;
  /** How many points knowing it is worth. */
  worth: 1 | 2;
}

/**
 * What kind of question comes when, and who it's about. When the packs have too few of one kind, others take its
 * place, but a quick game never asks for typing. It's only shorter when there is nothing else.
 */
export function planFor(length: Length, have: Record<Group, number>, ids: string[], random: () => number): Slot[] {
  const { total, likely: both, write: typed } = SIZES[length];
  const writes = typed ? have.write : 0;
  // Even, so that as many are about each of them.
  const about = Math.floor(Math.min(total - Math.min(both, have.likely), have.tap + writes) / 2) * 2;
  const likely = Math.min(have.likely, total - about);
  const write = Math.max(about - have.tap, Math.min(typed, writes, about));

  // One after the other about each person, in twos of the same kind, so both type as much. A tap to warm up.
  const taps = Array<Group>(about - write).fill('tap'),
    rest = [...taps, ...Array<Group>(write).fill('write')];
  const twos = Array.from({ length: about / 2 }, (_, i) => rest.slice(i * 2, i * 2 + 2));
  const order = [...twos.slice(0, 1), ...shuffled(twos.slice(1), random)].flat();
  const first = Math.floor(random() * ids.length);
  const slots: Slot[] = [];
  let shared = 0;
  for (let i = 0; i < about; i++) {
    slots.push({ group: order[i]!, subject: ids[(first + i) % ids.length]!, worth: 1 });
    for (; shared < Math.floor(((i + 1) * likely) / about); shared++)
      slots.push({ group: 'likely', subject: null, worth: 1 });
  }
  for (; shared < likely; shared++) slots.push({ group: 'likely', subject: null, worth: 1 });
  // The last one about each of them counts double.
  for (const id of ids) {
    const last = slots.findLast((slot) => slot.subject === id);
    if (last) last.worth = 2;
  }
  return slots;
}
