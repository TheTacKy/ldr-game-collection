import { describe, expect, it } from 'vitest';
import { LAYOUTS } from './layouts';
import { directionOf, fitSize, FRAMES, pageOf, stripLayout, STRIP, stripCaption } from './stripPicture';

describe('layouts', () => {
  it('has unique ids and always offers spare photos', () => {
    expect(new Set(LAYOUTS.map((l) => l.id)).size).toBe(LAYOUTS.length);
    for (const l of LAYOUTS) expect(l.photos).toBeGreaterThan(l.slots);
  });
  it.each(LAYOUTS.map((l) => [l.id, l] as const))('%s fits its slots exactly inside the margins', (_, l) => {
    const { slots, width, height } = stripLayout(l, 2);
    expect(slots).toHaveLength(l.slots);
    expect(new Set(slots.map((s) => `${s.x},${s.y}`)).size).toBe(l.slots);
    const last = slots.at(-1)!;
    expect(last.x + last.size + STRIP.margin).toBe(width);
    expect(last.y + last.size + STRIP.footer).toBe(height);
  });
});

describe('the page to draw on', () => {
  it('is as large as the server thinks', () => {
    const sizes = Object.fromEntries(LAYOUTS.map((l) => [l.id, pageOf(l).height]));
    expect(sizes).toEqual({
      '1x1': 1120,
      '1x2': 2062,
      '1x3': 2974,
      '1x4': 3887,
      '2x1': 616,
      '2x2': 1090,
      '2x3': 1564,
      '3x1': 434,
      '3x2': 753,
      '3x3': 1072,
    });
  });
});

describe('small print', () => {
  it('puts the title above the date, and leaves out what is not wanted', () => {
    const [title, date] = stripCaption('Beach day', { title: true, date: true });
    expect(title).toBe('Beach day');
    expect(stripCaption('Beach day', { title: true, date: false })).toEqual(['Beach day']);
    expect(stripCaption('Beach day', { title: false, date: true })).toEqual([date]);
    expect(stripCaption('Beach day', { title: false, date: false })).toEqual([]);
  });
  it('starts with their own words, if there are any', () => {
    expect(stripCaption('Beach day', { title: true, date: false }, 'Same time next week')).toEqual([
      'Same time next week',
      'Beach day',
    ]);
  });
  it('has room for three lines, without changing strips that have fewer', () => {
    const footer = (lines: number) => stripLayout(LAYOUTS[0]!, lines).footer;
    expect([footer(1), footer(2)]).toEqual([STRIP.footer, STRIP.footer]);
    expect(footer(3) - 3 * STRIP.caption * STRIP.lineHeight).toBeGreaterThan(40);
  });
  it('gets smaller instead of leaving the strip', () => {
    expect(fitSize(400, 840)).toBe(STRIP.caption);
    expect(fitSize(1680, 840)).toBe(STRIP.caption / 2);
  });
  it('is written in the direction of its first letter', () => {
    expect(directionOf('Same time next week')).toBe('ltr');
    expect(directionOf('… نفس الموعد!')).toBe('rtl');
    expect(directionOf('🍜 שבוע הבא with ramen')).toBe('rtl');
    expect(directionOf('Ramen שבוע הבא')).toBe('ltr');
    expect(directionOf('🍜!')).toBe('ltr');
  });
  it('is easy to read on every frame', () => {
    const light = (hex: string) =>
      [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => {
        const c = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
        return sum + weight * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
      }, 0);
    for (const { colour, ink } of FRAMES) {
      const [dark, bright] = [light(colour), light(ink)].sort((a, b) => a - b);
      expect((bright! + 0.05) / (dark! + 0.05)).toBeGreaterThan(4.5);
    }
  });
  it('leaves an even border when there is none', () => {
    const { slots, height } = stripLayout(LAYOUTS[0]!, 0),
      last = slots.at(-1)!;
    expect(height - last.y - last.size).toBe(STRIP.margin);
  });
});
