import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { Logo } from './Logo';

it('is a link home with the site’s name', () => {
  const html = renderToStaticMarkup(<Logo />);
  expect(html).toContain('href="/"');
  expect(html).toMatch(/LDR Game Collection<\/span><\/a>$/);
});
it('leaves a page’s own title outside the link', () => {
  const html = renderToStaticMarkup(<Logo title="Maya’s room" />);
  expect(html).toContain('aria-label="LDR Game Collection, home"');
  expect(html).toMatch(/<\/a><span class="wordmark">Maya’s room<\/span>$/);
});
