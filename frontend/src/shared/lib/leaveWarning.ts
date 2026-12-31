import { useEffect } from 'react';

/** Has the browser ask before the page is closed or reloaded. Returns what stops that. */
export function warnBeforeLeaving(page: EventTarget) {
  const warn = (e: Event) => e.preventDefault();
  page.addEventListener('beforeunload', warn);
  return () => page.removeEventListener('beforeunload', warn);
}

/** Asks for as long as there is something here that would be lost. */
export function useLeaveWarning(on: boolean) {
  useEffect(() => (on ? warnBeforeLeaving(window) : undefined), [on]);
}
