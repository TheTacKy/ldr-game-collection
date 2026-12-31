/** In the order of skribbl.io, a light one and then its dark one. */
export const PALETTE: readonly { name: string; value: string }[] = [
  { name: 'White', value: '#ffffff' },
  { name: 'Black', value: '#1c1e20' },
  { name: 'Light grey', value: '#c9ced0' },
  { name: 'Grey', value: '#7d8488' },
  { name: 'Red', value: '#c8372d' },
  { name: 'Dark red', value: '#7d1d18' },
  { name: 'Orange', value: '#ee7a24' },
  { name: 'Dark orange', value: '#b84f10' },
  { name: 'Yellow', value: '#e6a817' },
  { name: 'Dark yellow', value: '#a87608' },
  { name: 'Green', value: '#2a7f45' },
  { name: 'Dark green', value: '#174a29' },
  { name: 'Mint', value: '#63cfa6' },
  { name: 'Dark mint', value: '#2b8f6d' },
  { name: 'Sky blue', value: '#5cb8ea' },
  { name: 'Dark sky blue', value: '#2580b3' },
  { name: 'Sea blue', value: '#1f62b5' },
  { name: 'Dark sea blue', value: '#123c73' },
  { name: 'Purple', value: '#7b4bb0' },
  { name: 'Dark purple', value: '#482a6b' },
  { name: 'Pink', value: '#ee7fae' },
  { name: 'Dark pink', value: '#b5447a' },
  { name: 'Beige', value: '#f3cda5' },
  { name: 'Dark beige', value: '#cd9a6b' },
  { name: 'Brown', value: '#86542f' },
  { name: 'Dark brown', value: '#4e2f19' },
];

/** Hue from 0 to 360, and strength and lightness from 0 to 1. */
export interface Hsv {
  h: number;
  s: number;
  v: number;
}
export function toHsv(hex: string): Hsv {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
  const v = Math.max(r, g, b),
    range = v - Math.min(r, g, b);
  if (!range) return { h: 0, s: 0, v };
  const sixth = v === r ? (g - b) / range + 6 : v === g ? (b - r) / range + 2 : (r - g) / range + 4;
  return { h: (sixth % 6) * 60, s: range / v, v };
}
export function fromHsv({ h, s, v }: Hsv): string {
  const channel = (offset: number) => {
    const at = (offset + h / 60) % 6;
    const share = v * (1 - s * Math.max(0, Math.min(at, 4 - at, 1)));
    return Math.round(share * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${channel(5)}${channel(3)}${channel(1)}`;
}

const MOST_RECENT = 8;
/** The last colours used, newest first. The swatches are always in sight, so they don't count. */
export const remember = (recent: readonly string[], color: string): string[] =>
  PALETTE.some((c) => c.value === color)
    ? [...recent]
    : [color, ...recent.filter((c) => c !== color)].slice(0, MOST_RECENT);
