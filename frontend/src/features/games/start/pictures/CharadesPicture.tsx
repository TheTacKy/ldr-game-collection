import type { Look } from '../../../avatar/look';
import { Bubble, Someone } from './Someone';

/** You act on a small stage, and the other one guesses. */
export const CharadesPicture = ({ looks: [me, other] }: { looks: (Look | undefined)[] }) => (
  <svg viewBox="0 0 540 460">
    <path d="M196 30h148l106 372H90z" fill="#fff" opacity=".55" />
    <ellipse cx="270" cy="402" rx="200" ry="40" fill="#8b5f3f" />
    <ellipse cx="270" cy="390" rx="200" ry="40" fill="#b98459" />
    <ellipse cx="270" cy="390" rx="150" ry="28" fill="#cb9a70" />
    {/* Curtains, with a rail. */}
    <path d="M10 26h98c2 140-22 250-62 352H10z" fill="#9c3b3b" />
    <path d="M530 26h-98c-2 140 22 250 62 352h36z" fill="#9c3b3b" />
    <path
      d="M42 26c4 120-6 240-18 352M76 26c2 110-14 220-40 340M498 26c-4 120 6 240 18 352M464 26c-2 110 14 220 40 340"
      fill="none"
      stroke="#7c2c2c"
      strokeWidth="5"
    />
    <rect x="-4" y="12" width="548" height="16" rx="8" fill="#1c1e20" />
    <Someone look={me} x={250} y={396} size={3.1} />
    {/* Moving about. */}
    <g fill="none" stroke="#1c1e20" strokeWidth="5" strokeLinecap="round">
      <path d="M148 262c-14 16-14 38 0 54M126 250c-22 24-22 54 0 78M352 262c14 16 14 38 0 54M374 250c22 24 22 54 0 78" />
    </g>
    <Bubble x={440} y={112} width={178} to={458}>
      A penguin?
    </Bubble>
    <Someone look={other} x={466} y={456} size={2.3} left />
  </svg>
);
