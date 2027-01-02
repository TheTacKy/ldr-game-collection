import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { Home } from './Home';

// It's drawn on a canvas, which there is none of here.
vi.mock('../games/photobooth/strip/Strip', () => ({ Strip: () => null }));

const none = () => undefined;
const html = (props = {}) => renderToStaticMarkup(<Home onStart={none} {...props} />);

afterEach(() => vi.unstubAllGlobals());

it('offers playing, signing in and signing up side by side, and says why', () => {
  const page = html({ onAccount: none });
  for (const words of ['Create a room', 'Sign in', 'Sign up', 'keeps your avatars']) expect(page).toContain(words);
});
it('leaves the note out once it has been closed', () => {
  vi.stubGlobal('localStorage', { getItem: () => 'yes' });
  expect(html({ onAccount: none })).not.toContain('keeps your avatars');
});
it('shows only the username to somebody signed in', () => {
  const page = html({ onAccount: none, username: 'maya' });
  expect(page).toContain('maya');
  for (const words of ['Sign in', 'Sign up', 'keeps your avatars']) expect(page).not.toContain(words);
});
it('only offers playing where there are no accounts', () => {
  const page = html();
  expect(page).toContain('Create a room');
  for (const words of ['Sign in', 'Sign up', 'keeps your avatars']) expect(page).not.toContain(words);
});
