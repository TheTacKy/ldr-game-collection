import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import { Countdown } from './Countdown';

const draw = (game: string | undefined, seconds: number) =>
  renderToString(<Countdown game={game} seconds={seconds} />).replaceAll('<!-- -->', '');
/** What a screen reader hears. */
const said = (html: string) => html.match(/role="status">([^<]*)</)![1];

it('covers the page with the number and the game', () => {
  const html = draw('Charades', 2);
  expect(html).toContain('class="countdown" aria-hidden="true"');
  expect(html).toContain('>2</span>');
  expect(html).toContain('Charades');
  expect(html).toContain('Walk away to stop it');
});

it('says each number once, and how to stop it only at the start', () => {
  expect(said(draw('Charades', 3))).toBe('Charades starts in 3. Walk away to stop it.');
  expect(said(draw('Charades', 2))).toBe('Charades starts in 2');
  expect(draw('Charades', 2).match(/role=|aria-live/g)).toHaveLength(1);
});

it('is gone when nothing is starting, but keeps listening for the next time', () => {
  const html = draw(undefined, 0);
  expect(html).not.toContain('class="countdown"');
  expect(said(html)).toBe('');
});

it('doesn’t offer to stop a game that has started', () => {
  const html = renderToString(<Countdown game="Charades" seconds={1} opening />);
  expect(html).toContain('>1</span>');
  expect(html).not.toContain('Walk away');
});
