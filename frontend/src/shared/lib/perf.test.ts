import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetModules();
});

it('logs durations only when enabled for the tab', async () => {
  const store = new Map<string, string>();
  vi.stubGlobal('location', { search: '?perf=1' });
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
  });
  const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
  const { perfSpan, perfEvent } = await import('./perf');
  const done = perfSpan('camera.get_user_media');
  done('ready');
  done('duplicate');
  perfEvent('space.walk.idle');
  expect(store.get('ldr-perf')).toBe('yes');
  expect(info).toHaveBeenCalledTimes(2);
  expect(info.mock.calls[0]![0]).toMatch(/^\[ldr-perf\] .*"duration_ms":\d/);
  expect(info.mock.calls[0]![0]).not.toContain('duplicate');
});

it('does not log outside a browser', async () => {
  const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
  const { perfSpan, perfEvent } = await import('./perf');
  perfSpan('test')();
  perfEvent('test');
  expect(info).not.toHaveBeenCalled();
});
