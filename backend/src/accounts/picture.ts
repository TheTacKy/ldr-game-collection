import { crc32 } from 'node:zlib';

/** The website makes them 192 by 253. */
const MAX_SIDE = 512;
const fits = (width: number, height: number) => width > 0 && height > 0 && width <= MAX_SIDE && height <= MAX_SIDE;
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** Follows every part of the file to its very end, so that nothing else can be hidden in or after the picture. */
function isPng(bytes: Buffer): boolean {
  if (!bytes.subarray(0, 8).equals(PNG)) return false;
  let at = 8,
    drawn = false;
  for (let first = true; at + 12 <= bytes.length; first = false) {
    const size = bytes.readUInt32BE(at),
      type = bytes.toString('latin1', at + 4, at + 8),
      end = at + 12 + size;
    if (end > bytes.length || crc32(bytes.subarray(at + 4, end - 4)) !== bytes.readUInt32BE(end - 4)) return false;
    if (first && (type !== 'IHDR' || size !== 13)) return false;
    if (first && !fits(bytes.readUInt32BE(at + 8), bytes.readUInt32BE(at + 12))) return false;
    if (type === 'IDAT') drawn = true;
    if (type === 'IEND') return drawn && end === bytes.length;
    at = end;
  }
  return false;
}

function webpSize(type: string, data: Buffer): [number, number] | null {
  if (type === 'VP8X' && data.length === 10) return [data.readUIntLE(4, 3) + 1, data.readUIntLE(7, 3) + 1];
  if (type === 'VP8L' && data.length > 5 && data[0] === 0x2f) {
    const bits = data.readUInt32LE(1);
    return [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1];
  }
  if (type === 'VP8 ' && data.length > 10 && data.readUIntBE(3, 3) === 0x9d012a)
    return [data.readUInt16LE(6) & 0x3fff, data.readUInt16LE(8) & 0x3fff];
  return null;
}
function isWebp(bytes: Buffer): boolean {
  if (bytes.length < 20 || bytes.toString('latin1', 0, 4) !== 'RIFF' || bytes.toString('latin1', 8, 12) !== 'WEBP')
    return false;
  if (bytes.readUInt32LE(4) !== bytes.length - 8) return false;
  let at = 12,
    drawn = false;
  while (at + 8 <= bytes.length) {
    const type = bytes.toString('latin1', at, at + 4),
      size = bytes.readUInt32LE(at + 4),
      end = at + 8 + size;
    if (end > bytes.length) return false;
    if (/^VP8[ LX]$/.test(type)) {
      const found = webpSize(type, bytes.subarray(at + 8, end));
      if (!found || !fits(...found)) return false;
      drawn ||= type !== 'VP8X';
    } else if (at === 12 || !/^(ALPH|ICCP)$/.test(type)) return false; // No animations, and no notes about where it was taken.
    at = end + (size % 2);
  }
  return drawn && at === bytes.length;
}

/** What kind of picture these bytes really are, whatever they were said to be. */
export const pictureType = (bytes: Buffer): 'image/png' | 'image/webp' | null =>
  isPng(bytes) ? 'image/png' : isWebp(bytes) ? 'image/webp' : null;
