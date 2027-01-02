import type { Look } from '../../../avatar/look';
import { Bubble, Someone } from './Someone';

/** One question, and what each of them says. */
export const QuizPicture = ({ looks: [me, other] }: { looks: (Look | undefined)[] }) => (
  <svg viewBox="0 0 540 460">
    <rect x="62" y="6" width="416" height="86" rx="16" fill="#1c1e20" />
    <text x="270" y="59" fontSize="29" style={{ fill: '#fff' }}>
      Best thing for breakfast?
    </text>
    <ellipse cx="140" cy="444" rx="86" ry="14" fill="#b9c0c3" />
    <ellipse cx="400" cy="444" rx="86" ry="14" fill="#b9c0c3" />
    <Someone look={me} x={140} y={446} size={2.65} />
    <Someone look={other} x={400} y={446} size={2.65} left />
    <Bubble x={140} y={146} width={186} to={146}>
      Pancakes
    </Bubble>
    <Bubble x={400} y={146} width={214} to={394}>
      Cold pizza?
    </Bubble>
  </svg>
);
