import { useEffect, type RefObject } from 'react';
import { useLatest } from '../../../shared/lib/useLatest';
import type { ToolChoice } from './useTools';

export type KeyAction = 'brush' | 'fill' | 'eraser' | 'undo' | 'redo';
type Press = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'>;
const KEYS: Record<string, KeyAction> = { b: 'brush', f: 'fill', e: 'eraser', u: 'undo' };

/** What a key does while drawing. With `only`, the other tools have no key. */
export function keyOf(e: Press, typing: boolean, only?: readonly ToolChoice[]): KeyAction | null {
  if (typing || e.altKey) return null;
  const key = e.key.toLowerCase();
  if (!e.ctrlKey && !e.metaKey) {
    const action = KEYS[key] ?? null;
    return action && action !== 'undo' && action !== 'redo' && only && !only.includes(action) ? null : action;
  }
  if (key === 'z') return e.shiftKey ? 'redo' : 'undo';
  return key === 'y' ? 'redo' : null;
}
const TYPING = 'textarea, select, [contenteditable], input:not([type=radio], [type=checkbox], [type=range])';

export function useKeys(on: boolean, act: (action: KeyAction) => void, drop: () => void, only?: readonly ToolChoice[]) {
  const latest = useLatest({ act, drop, only });
  useEffect(() => {
    if (!on) return;
    const press = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return latest.current.drop();
      const action = keyOf(e, e.target instanceof Element && e.target.matches(TYPING), latest.current.only);
      if (!action) return;
      e.preventDefault();
      latest.current.act(action);
    };
    addEventListener('keydown', press);
    return () => removeEventListener('keydown', press);
  }, [on, latest]);
}

export type Pointer = Pick<PointerEvent, 'pointerId' | 'pointerType'>;
type PenEvent = Pointer & Pick<PointerEvent, 'type' | 'isPrimary' | 'button' | 'buttons'>;
type PenStep = 'start' | 'restart' | 'draw' | 'release' | 'end' | 'lost';

/** What a pointer means for the line being drawn by `held`, or null if it means nothing: a second finger, or a palm. */
export function penStep(e: PenEvent, held: Pointer | null, clicks: boolean): PenStep | null {
  if (e.type === 'pointerdown') {
    if (!e.isPrimary || e.button !== 0) return null;
    if (!held) return 'start';
    if (e.pointerType !== held.pointerType) return null;
    // Of each kind only one pointer is primary, so the one from before has gone without letting go.
    return clicks ? 'end' : 'restart';
  }
  if (e.pointerId !== held?.pointerId) return null;
  // A button let go in another window is never heard of.
  if (e.type === 'pointermove') return clicks || e.buttons & 1 ? 'draw' : 'lost';
  return clicks && e.type === 'pointerup' && e.button !== 0 ? null : 'release';
}

/** This far is one step: less than any mouse wheel turns at once, and a small movement on a trackpad. */
const NOTCH = 50;
/** Calls `step` with 1 for every notch the wheel is turned up over an element, and -1 for down. */
export function useWheel(ref: RefObject<HTMLElement | null>, on: boolean, step: (by: 1 | -1) => void) {
  const latest = useLatest(step);
  useEffect(() => {
    const element = ref.current;
    if (!on || !element) return;
    let turned = 0;
    const turn = (e: WheelEvent) => {
      if (e.ctrlKey) return; // Zooms in on everything.
      e.preventDefault();
      // Some browsers count in lines.
      turned += e.deltaMode ? e.deltaY * NOTCH : e.deltaY;
      if (Math.abs(turned) < NOTCH) return;
      latest.current(turned < 0 ? 1 : -1);
      turned = 0;
    };
    element.addEventListener('wheel', turn, { passive: false });
    return () => element.removeEventListener('wheel', turn);
  }, [ref, on, latest]);
}
