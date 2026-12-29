import { expect, it } from 'vitest';
import { clock } from './useClock';

it('shows minutes and seconds', () => {
  expect([180, 65, 9, 0].map(clock)).toEqual(['3:00', '1:05', '0:09', '0:00']);
});
