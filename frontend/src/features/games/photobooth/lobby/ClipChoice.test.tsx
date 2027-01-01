import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import { ClipChoice } from './ClipChoice';

const draw = (on: boolean, able = true) => renderToString(<ClipChoice {...{ on, able }} onChange={() => undefined} />);

it('can be turned on and off, and says what is filmed', () => {
  expect(draw(false)).toContain('Also make a short clip');
  expect(draw(false)).toContain('no sound');
  expect([draw(false), draw(true)].map((html) => html.includes('checked=""'))).toEqual([false, true]);
});
it('is hidden where the browser can’t record, unless the other one’s will film them both', () => {
  expect(draw(false, false)).toBe('');
  expect(draw(true, false)).toContain('checked=""');
  expect(draw(true, false)).toContain('This browser can’t make one');
});
