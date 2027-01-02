import { createContext, useContext, type MouseEvent } from 'react';
import { HOME } from '../lib/routes';
import './logo.css';

export const APP_NAME = 'LDR Game Collection';

/** Goes to the home page, after asking if something would be lost. Without it the link just opens the page. */
export const GoHome = createContext<(() => void) | null>(null);

/** The way home, at the top left of every page. Next to a page's own title it's only the picture. */
export function Logo({ title = APP_NAME }: { title?: string }) {
  const goHome = useContext(GoHome),
    named = title === APP_NAME;
  const onClick = (event: MouseEvent) => {
    // With a key held down it opens in a new tab, like any link.
    if (!goHome || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    goHome();
  };
  return (
    <>
      <a className="logo" href={HOME} title="Home" aria-label={`${APP_NAME}, home`} onClick={onClick}>
        <svg viewBox="8 0 16 32" aria-hidden="true">
          <rect x="9" y="1" width="14" height="30" rx="1.5" fill="currentColor" />
          <path d="M11.5 3.5h9v7h-9zM11.5 12.5h9v7h-9zM11.5 21.5h9v7h-9z" fill="var(--surface)" />
        </svg>
        {named && <span className="wordmark">{APP_NAME}</span>}
      </a>
      {!named && <span className="wordmark">{title}</span>}
    </>
  );
}
