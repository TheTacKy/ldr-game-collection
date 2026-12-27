import { describe, expect, it } from 'vitest';
import { LAYOUTS } from './layouts';
import { stripLayout, STRIP, stripCaption } from './stripPicture';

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

describe('small print', () => {
  it('puts the title above the date, and leaves out what is not wanted', () => {
    const [title, date] = stripCaption('Beach day', { title: true, date: true });
    expect(title).toBe('Beach day');
    expect(stripCaption('Beach day', { title: true, date: false })).toEqual(['Beach day']);
    expect(stripCaption('Beach day', { title: false, date: true })).toEqual([date]);
    expect(stripCaption('Beach day', { title: false, date: false })).toEqual([]);
  });
  it('leaves an even border when there is none', () => {
    const { slots, height } = stripLayout(LAYOUTS[0]!, 0),
      last = slots.at(-1)!;
    expect(height - last.y - last.size).toBe(STRIP.margin);
  });
});
