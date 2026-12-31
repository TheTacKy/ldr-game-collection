/** After a pause, such as the tab being hidden, go on from here instead of leaping ahead. */
const LONGEST_STEP_MS = 100;

/** Calls `step` for each picture drawn while it answers true, and rests until `run` otherwise. */
export function frameLoop(step: (ms: number, now: number) => boolean) {
  let frame = 0,
    last = 0;
  const tick = (now: number) => {
    frame = 0;
    const ms = Math.min(Math.max(0, now - last), LONGEST_STEP_MS);
    last = now;
    // The first picture may have begun before `run` was called. No time has passed for `step` yet, so wait for the next.
    if (!ms || step(ms, now)) frame = requestAnimationFrame(tick);
  };
  return {
    run() {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    },
    stop() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    },
  };
}
