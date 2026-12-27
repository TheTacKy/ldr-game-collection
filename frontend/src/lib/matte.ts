/** Turns the model's soft confidence (0..1) into a firmer edge. */
export function firm(confidence: number, low = 0.3, high = 0.75): number {
  const t = Math.min(1, Math.max(0, (confidence - low) / (high - low)));
  return t * t * (3 - 2 * t);
}

/** Mean over a (2r+1)² window, clamped at the borders, in O(pixels). */
export function boxBlur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const rows = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  for (let y = 0; y < h; y++) {
    let sum = 0;
    for (let x = 0; x <= Math.min(r, w - 1); x++) sum += src[y * w + x]!;
    for (let x = 0; x < w; x++) {
      const from = Math.max(0, x - r),
        to = Math.min(w - 1, x + r);
      rows[y * w + x] = sum / (to - from + 1);
      if (x + r + 1 < w) sum += src[y * w + x + r + 1]!;
      if (x - r >= 0) sum -= src[y * w + x - r]!;
    }
  }
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let y = 0; y <= Math.min(r, h - 1); y++) sum += rows[y * w + x]!;
    for (let y = 0; y < h; y++) {
      const from = Math.max(0, y - r),
        to = Math.min(h - 1, y + r);
      out[y * w + x] = sum / (to - from + 1);
      if (y + r + 1 < h) sum += rows[(y + r + 1) * w + x]!;
      if (y - r >= 0) sum -= rows[(y - r) * w + x]!;
    }
  }
  return out;
}

export interface Plane {
  data: Float32Array;
  width: number;
  height: number;
}

/**
 * Enlarges a small mask while snapping its edge to edges in the photo
 * (a fast guided filter). `guide` is the photo's brightness at mask size and
 * `fullGuide` the same at photo size, both 0..1.
 */
export function guidedUpscale(
  mask: Plane,
  guide: Float32Array,
  fullGuide: Plane,
  radius = 4,
  eps = 0.0008,
): Float32Array {
  const { width: w, height: h, data: p } = mask;
  const n = w * h;
  const ip = new Float32Array(n),
    ii = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    ip[i] = guide[i]! * p[i]!;
    ii[i] = guide[i]! * guide[i]!;
  }
  const meanI = boxBlur(guide, w, h, radius),
    meanP = boxBlur(p, w, h, radius);
  const corrIP = boxBlur(ip, w, h, radius),
    corrII = boxBlur(ii, w, h, radius);
  const a = new Float32Array(n),
    b = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    a[i] = (corrIP[i]! - meanI[i]! * meanP[i]!) / (corrII[i]! - meanI[i]! * meanI[i]! + eps);
    b[i] = meanP[i]! - a[i]! * meanI[i]!;
  }
  const A = boxBlur(a, w, h, radius),
    B = boxBlur(b, w, h, radius);

  const { width: W, height: H, data: g } = fullGuide;
  const out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const fy = Math.min(h - 1, Math.max(0, ((y + 0.5) * h) / H - 0.5));
    const y0 = Math.floor(fy),
      y1 = Math.min(h - 1, y0 + 1),
      ty = fy - y0;
    for (let x = 0; x < W; x++) {
      const fx = Math.min(w - 1, Math.max(0, ((x + 0.5) * w) / W - 0.5));
      const x0 = Math.floor(fx),
        x1 = Math.min(w - 1, x0 + 1),
        tx = fx - x0;
      const i00 = y0 * w + x0,
        i01 = y0 * w + x1,
        i10 = y1 * w + x0,
        i11 = y1 * w + x1;
      const c00 = (1 - tx) * (1 - ty),
        c01 = tx * (1 - ty),
        c10 = (1 - tx) * ty,
        c11 = tx * ty;
      const av = A[i00]! * c00 + A[i01]! * c01 + A[i10]! * c10 + A[i11]! * c11;
      const bv = B[i00]! * c00 + B[i01]! * c01 + B[i10]! * c10 + B[i11]! * c11;
      out[y * W + x] = Math.min(1, Math.max(0, av * g[y * W + x]! + bv));
    }
  }
  return out;
}
