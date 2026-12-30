import { expect, test } from 'vitest';
import { OPTIONS, STARTERS, type Part } from './look';

test('ids are used once in each part', () => {
  for (const options of Object.values(OPTIONS)) expect(new Set(options.map((o) => o.id)).size).toBe(options.length);
});
test('the ready-made people only wear what can be picked', () => {
  for (const look of Object.values(STARTERS))
    for (const part of Object.keys(OPTIONS) as Part[]) expect(OPTIONS[part].map((o) => o.id)).toContain(look[part]);
});
