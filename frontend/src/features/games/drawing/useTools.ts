import { useState } from 'react';
import { PALETTE, remember } from './palette';
import { toolOf } from './shape';
import type { Stroke, Tool } from './strokes';

/** What can be chosen beside the page. “Filled in” makes the solid shapes, and `pick` takes a colour from the page. */
export type ToolChoice = Exclude<Tool, 'solidBox' | 'solidOval' | 'clear'> | 'pick';

export const WIDTH = { min: 4, max: 120, start: 10 };
export const ALPHA = { min: 10, max: 100, step: 5 };

/** What somebody draws with. Kept for the whole game, so that the next page starts with the same. */
export function useTools(startWidth = WIDTH.start) {
  const [tool, choose] = useState<ToolChoice>('brush');
  /** What to go back to once a colour is picked from the page. */
  const [before, setBefore] = useState<Exclude<ToolChoice, 'pick'>>('brush');
  const [filled, setFilled] = useState(false);
  const [color, mix] = useState(PALETTE.find((c) => c.name === 'Black')!.value);
  const [width, resize] = useState(startWidth);
  const [alpha, setAlpha] = useState(ALPHA.max);
  const [recent, setRecent] = useState<readonly string[]>([]);
  /** A click starts a line and another one ends it, instead of holding the button down. */
  const [clicks, setClicks] = useState(false);

  const setTool = (next: ToolChoice) => {
    choose(next);
    if (next !== 'pick') setBefore(next);
  };
  /** The eraser has no colour, so choosing one means going back to the brush. */
  const setColor = (next: string) => {
    mix(next);
    if (tool === 'eraser') setTool('brush');
  };
  /** What the next stroke is drawn with. */
  const pen: Omit<Stroke, 'points'> = { tool: toolOf(tool === 'pick' ? before : tool, filled), color, width, alpha };
  return {
    tool,
    filled,
    color,
    width,
    alpha,
    clicks,
    recent,
    pen,
    setTool,
    setFilled,
    setColor,
    setAlpha,
    setClicks,
    setWidth: (next: number | ((width: number) => number)) =>
      resize((was) => Math.min(WIDTH.max, Math.max(WIDTH.min, typeof next === 'number' ? next : next(was)))),
    /** Takes a colour from the page, and goes back to the tool from before. */
    pickUp(next: string) {
      mix(next);
      setTool(before === 'eraser' ? 'brush' : before);
    },
    /** Remembers the colour, once something is drawn with it. */
    noteUse: () => setRecent((was) => remember(was, color)),
  };
}
export type Drawer = ReturnType<typeof useTools>;
