let last = Promise.resolve();

/** Draws pictures one at a time with a breath between, because many fills in a row would freeze the page. */
export function drawSoon(draw: () => unknown, signal: AbortSignal) {
  last = last
    .then(() => new Promise<void>((resolve) => setTimeout(resolve)))
    .then(async () => {
      if (!signal.aborted) await draw();
    })
    // Reported, and the ones after it are still drawn.
    .catch((error: unknown) => reportError(error));
}
