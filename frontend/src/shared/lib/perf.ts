/** Opt-in performance logging. Add `?perf=1` once to enable logs for this tab. */
const enabled = (() => {
  if (typeof location === 'undefined' || typeof sessionStorage === 'undefined') return false;
  try {
    if (new URLSearchParams(location.search).get('perf') === '1') sessionStorage.setItem('ldr-perf', 'yes');
    return sessionStorage.getItem('ldr-perf') === 'yes';
  } catch {
    return new URLSearchParams(location.search).get('perf') === '1';
  }
})();

/** Logs duration only. Call the returned function when the measured work completes. */
export function perfSpan(event: string) {
  const started = performance.now();
  let finished = false;
  return (result?: string) => {
    if (!enabled || finished) return;
    finished = true;
    console.info(
      `[ldr-perf] ${JSON.stringify({ event, result, duration_ms: Math.round((performance.now() - started) * 10) / 10 })}`,
    );
  };
}

/** Emits a point-in-time event without user, room, or media data. */
export function perfEvent(event: string, detail?: string) {
  if (enabled) console.info(`[ldr-perf] ${JSON.stringify({ event, detail, at_ms: Math.round(performance.now()) })}`);
}
