import { expect, it, vi } from 'vitest';
import { untilSecond, useSecondsTo } from './useSecondsTo';

/** Just enough of React to run the hook as one component would, with effects after each render. */
const react = vi.hoisted(() => {
  const slots: any[] = [];
  let at = 0,
    due: (() => void)[] = [];
  return {
    useState: (first: () => unknown) => {
      const i = at++;
      slots[i] ??= { value: first() };
      return [slots[i].value, (value: unknown) => (slots[i].value = value)];
    },
    useEffect: (run: () => void, [dep]: unknown[]) => {
      const i = at++;
      if (!slots[i] || slots[i].dep !== dep) due.push(run);
      slots[i] = { dep };
    },
    render: <T>(hook: () => T) => {
      at = 0;
      const value = hook();
      due.splice(0).forEach((run) => run());
      return value;
    },
  };
});
vi.mock('react', () => react);

it('schedules only at the next displayed second boundary', () => {
  expect(untilSecond(3500)).toBe(500);
  expect(untilSecond(2000)).toBe(1000);
  expect(untilSecond(1)).toBe(1);
  expect(untilSecond(0)).toBe(0);
  expect(untilSecond(-100)).toBe(0);
});
it('is right from the first moment a clock starts again, however long it was stopped', () => {
  vi.useFakeTimers();
  vi.stubGlobal('window', globalThis);
  const show = (at: number | null) => react.render(() => useSecondsTo(at));
  expect(show(null)).toBe(0);
  vi.advanceTimersByTime(60_000);
  expect(show(Date.now() + 5000)).toBe(5);
  show(null);
  vi.advanceTimersByTime(3000);
  expect(show(Date.now() + 4500)).toBe(5);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
