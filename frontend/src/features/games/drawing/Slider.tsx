import type { CSSProperties } from 'react';

interface Props {
  /** The words above it, on the left and on the right. */
  name: string;
  value: string;
  /** Its whole name for a screen reader, if that's more than `name`. */
  label?: string;
  says?: string;
  min: number;
  max: number;
  step?: number;
  at: number;
  /** A CSS picture of what it goes from and to. */
  track: string;
  onMove: (to: number) => void;
  /** Gives the keyboard back after a drag, or the slider would keep the tool keys. */
  letGo?: boolean;
}

export function Slider({ name, value, label = name, says = value, min, max, step, at, track, onMove, letGo }: Props) {
  return (
    <label className="easel-slider">
      <span>
        <span>{name}</span> <span>{value}</span>
      </span>
      <input
        type="range"
        {...{ min, max, step }}
        value={at}
        aria-label={label}
        aria-valuetext={says}
        style={{ '--track': track } as CSSProperties}
        onChange={(e) => onMove(e.target.valueAsNumber)}
        onPointerUp={letGo ? (e) => e.currentTarget.blur() : undefined}
      />
    </label>
  );
}
