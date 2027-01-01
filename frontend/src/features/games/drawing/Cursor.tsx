import { useEffect, useRef, type CSSProperties, type RefObject } from 'react';
import type { ToolChoice } from './Tools';
import type { Stroke } from './strokes';

/** How long a new size shows in the middle of the page, when it's chosen beside it. */
const SHOW_MS = 900;

interface Props extends Pick<Stroke, 'color' | 'width' | 'alpha'> {
  page: RefObject<HTMLCanvasElement | null>;
  /** What the page is seen through, if not all of it is in sight. */
  frame?: RefObject<HTMLElement | null>;
  tool: ToolChoice;
}

/** What the brush will paint, following the pointer over the page. It's moved by hand, as React would lag behind. */
export function Cursor({ page, frame, tool, color, width, alpha }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const isSquare = tool === 'fill' || tool === 'pick';
  useEffect(() => {
    const canvas = page.current,
      cursor = ref.current;
    if (!canvas || !cursor) return;
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const { left, top } = canvas.getBoundingClientRect();
      cursor.style.transform = `translate(${e.clientX - left}px, ${e.clientY - top}px)`;
      cursor.dataset.shown = 'over';
    };
    const leave = () => delete cursor.dataset.shown;
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerenter', move);
    canvas.addEventListener('pointerleave', leave);
    return () => {
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerenter', move);
      canvas.removeEventListener('pointerleave', leave);
    };
  }, [page]);

  const before = useRef(width);
  useEffect(() => {
    const canvas = page.current,
      cursor = ref.current;
    if (before.current === width) return;
    before.current = width;
    if (!canvas || !cursor || isSquare || cursor.dataset.shown === 'over') return;
    const box = canvas.getBoundingClientRect(),
      sight = frame?.current?.getBoundingClientRect() ?? box;
    const [x, y] = [sight.left + sight.width / 2 - box.left, sight.top + sight.height / 2 - box.top];
    cursor.style.transform = `translate(${x}px, ${y}px)`;
    cursor.dataset.shown = 'middle';
    const timer = setTimeout(() => {
      if (cursor.dataset.shown === 'middle') delete cursor.dataset.shown;
    }, SHOW_MS);
    return () => clearTimeout(timer);
  }, [page, frame, width, isSquare]);

  const erases = tool === 'eraser';
  const style = { '--size': width, '--color': erases ? '#fff' : color, '--alpha': erases ? 1 : alpha / 100 };
  return (
    <div
      ref={ref}
      className="easel-cursor"
      data-square={isSquare || undefined}
      style={style as CSSProperties}
      aria-hidden
    />
  );
}
