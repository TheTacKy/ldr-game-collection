import { expect, test } from 'vitest';
import { BASICS, OPTIONS, STARTERS, type Part } from './look';

test('ids are used once in each part', () => {
  for (const options of Object.values(OPTIONS)) expect(new Set(options.map((o) => o.id)).size).toBe(options.length);
});
test('the ready-made people only wear what can be picked', () => {
  for (const { extras, ownFace, ...parts } of [...BASICS, ...Object.values(STARTERS)]) {
    expect(ownFace).toBe(false);
    for (const [part, id] of Object.entries(parts)) expect(OPTIONS[part as Part].map((o) => o.id)).toContain(id);
    for (const { id } of extras) expect(OPTIONS.extra.map((o) => o.id)).toContain(id);
  }
});
test('the two basic people only differ in their hair', () => {
  expect({ ...BASICS[0], hair: '' }).toEqual({ ...BASICS[1], hair: '' });
});
