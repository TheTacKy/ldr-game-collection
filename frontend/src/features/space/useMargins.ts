import { useLayoutEffect, useRef, useState } from 'react';
import type { Floor } from '../room/room';
import { NO_MARGINS, type Margins } from './margins';

/** Pixels kept free between somebody and the edge of the page. */
const GAP = 10;

export interface Surroundings {
  margins: Margins;
  /** From the floor to the edge of the page, in the floor's units, for whatever may go further than somebody's body. */
  page: { left: number; right: number };
  /** Pixels in one unit. */
  scale: number;
}

/**
 * Measures how far anybody can walk around the floor without being cut off. They stand on their place with their
 * feet, so there has to be room for a body and a name above it, and nobody stands in front of the buttons at the top.
 */
export function useMargins({ width }: Pick<Floor, 'width'>, people: number) {
  const pageRef = useRef<HTMLDivElement>(null),
    floorRef = useRef<HTMLDivElement>(null);
  const [around, setAround] = useState<Surroundings>({ margins: NO_MARGINS, page: { left: 0, right: 0 }, scale: 1 });
  useLayoutEffect(() => {
    const page = pageRef.current!,
      floor = floorRef.current!;
    const measure = () => {
      const outer = page.getBoundingClientRect(),
        inner = floor.getBoundingClientRect(),
        bar = page.querySelector('.topbar')?.getBoundingClientRect(),
        body = floor.querySelector<HTMLElement>('.walker'),
        name = floor.querySelector<HTMLElement>('.walker-name');
      const scale = inner.width / width;
      if (!scale || !body) return;
      const half = body.offsetWidth / 2,
        tall = body.offsetHeight + (name?.offsetHeight ?? 0);
      const units = (pixels: number) => Math.max(0, Math.round((pixels / scale) * 10) / 10);
      const next: Surroundings = {
        margins: {
          left: units(inner.left - outer.left - half - GAP),
          right: units(outer.right - inner.right - half - GAP),
          top: units(inner.top - (bar?.bottom ?? outer.top) - tall),
          bottom: units(outer.bottom - inner.bottom - GAP),
        },
        page: { left: units(inner.left - outer.left), right: units(outer.right - inner.right) },
        scale,
      };
      setAround((now) => (JSON.stringify(now) === JSON.stringify(next) ? now : next));
    };
    measure();
    const watch = new ResizeObserver(measure);
    // What's above the floor can grow and push it down.
    for (const element of [page, floor, ...page.querySelectorAll('.topbar, .space-top, .walker')])
      watch.observe(element);
    return () => watch.disconnect();
  }, [width, people]);
  return { pageRef, floorRef, around };
}
