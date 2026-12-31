import type { ChoiceState } from '../../packs/PackPicker';

const SHOWN = 2;

/** Where the ideas come from, in a few words. Only packs that count: a personal one needs both. */
export function ideaSummary(prompts: boolean, { packs, ticked, picked }: ChoiceState): string {
  if (!prompts) return 'No prompts';
  const mix = ticked.includes('mix'),
    on = picked.split(' ');
  const names = packs.filter((p) => on.includes(p.id) && !(mix && p.kind === 'everyday')).map((p) => p.name);
  if (mix) names.unshift('Mix');
  const more = names.length - SHOWN;
  return names.slice(0, SHOWN).join(', ') + (more > 0 ? ` and ${more} more` : '');
}
