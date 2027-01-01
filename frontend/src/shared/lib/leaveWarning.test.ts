import { expect, it } from 'vitest';
import { warnBeforeLeaving } from './leaveWarning';

it('asks before the page is closed or reloaded, until there is nothing to lose', () => {
  const page = new EventTarget(),
    leave = () => !page.dispatchEvent(new Event('beforeunload', { cancelable: true }));
  const stop = warnBeforeLeaving(page);
  expect(leave()).toBe(true);
  stop();
  expect(leave()).toBe(false);
});
