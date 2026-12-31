import { expect, it } from 'vitest';
import type { ChoiceState } from '../../packs/PackPicker';
import { ideaSummary } from './summary';

const pack = (id: string, kind: 'everyday' | 'extra' | 'personal') => ({ id, name: id.toUpperCase(), about: '', kind });
const packs = [pack('easy', 'everyday'), pack('show', 'everyday'), pack('anime', 'extra'), pack('closer', 'personal')];
const choice = (ticked: string[], picked: string): ChoiceState => ({ packs, ticked, picked });

it('says what the ideas come from', () => {
  expect(ideaSummary(true, choice(['mix'], 'easy show'))).toBe('Mix');
  expect(ideaSummary(true, choice(['mix', 'anime'], 'easy show anime'))).toBe('Mix, ANIME');
  expect(ideaSummary(true, choice(['easy'], 'easy'))).toBe('EASY');
  expect(ideaSummary(true, choice(['easy', 'show', 'anime'], 'easy show anime'))).toBe('EASY, SHOW and 1 more');
  expect(ideaSummary(false, choice(['mix'], 'easy show'))).toBe('No prompts');
});
it('doesn’t count a personal pack until both have said yes', () =>
  expect(ideaSummary(true, choice(['mix', 'closer'], 'easy show'))).toBe('Mix'));
