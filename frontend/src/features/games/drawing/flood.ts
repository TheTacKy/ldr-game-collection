/** How far a channel may be from where the fill started, so that soft edges are filled too. */
const TOLERANCE = 48;

/** A test for looking like `start`. Neighbours are often the very same colour, so it remembers the last answer. */
function matcher(start: number) {
  const alpha = start >>> 24;
  // Colours count for as much as can be seen of them, or the faintest edge on a see-through page would be a wall.
  const channel = (pixel: number, shift: number) => (((pixel >>> shift) & 255) * (pixel >>> 24)) / 255;
  const r = channel(start, 0),
    g = channel(start, 8),
    b = channel(start, 16);
  let last = start,
    answer = true;
  return (pixel: number) => {
    if (pixel === start) return true;
    if (pixel === last) return answer;
    last = pixel;
    return (answer =
      Math.abs((pixel >>> 24) - alpha) <= TOLERANCE &&
      Math.abs(channel(pixel, 0) - r) <= TOLERANCE &&
      Math.abs(channel(pixel, 8) - g) <= TOLERANCE &&
      Math.abs(channel(pixel, 16) - b) <= TOLERANCE);
  };
}

/** The area around a point that looks the same, as a mask of ones, and one pixel more so that no pale rim is left. */
export function flood(pixels: Uint32Array, width: number, height: number, x: number, y: number): Uint8Array {
  const area = new Uint8Array(width * height),
    grown = new Uint8Array(width * height);
  const from = Math.min(y, height - 1) * width + Math.min(x, width - 1);
  const matches = matcher(pixels[from]!);
  const todo = [from];
  while (todo.length) {
    const at = todo.pop()!;
    if (area[at]) continue;
    const start = at - (at % width),
      end = start + width;
    let left = at,
      right = at + 1;
    while (left > start && matches(pixels[left - 1]!)) left--;
    while (right < end && matches(pixels[right]!)) right++;
    area.fill(1, left, right);
    grown.fill(1, Math.max(start, left - 1), Math.min(end, right + 1));
    // One place to go on from for every stretch above and below. Never diagonally, or it would slip through thin lines.
    for (const next of [left - width, left + width]) {
      if (next < 0 || next >= area.length) continue;
      const stop = next + right - left;
      grown.fill(1, next, stop);
      let inside = false;
      for (let i = next; i < stop; i++) {
        const now = !area[i] && matches(pixels[i]!);
        if (now && !inside) todo.push(i);
        inside = now;
      }
    }
  }
  return grown;
}
