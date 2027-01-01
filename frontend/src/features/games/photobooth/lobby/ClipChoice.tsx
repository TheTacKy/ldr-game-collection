import { Check } from '../../../../shared/ui/Check';

interface Props {
  on: boolean;
  /** Whether this browser can make one. */
  able: boolean;
  onChange: (on: boolean) => void;
}

/** Whether to film the moments before each photo too. Pressing Ready while it's on is the yes to it. */
export function ClipChoice({ on, able, onChange }: Props) {
  // The other browser may still film them both, so nobody is ready for that without seeing it.
  if (!able && !on) return null;
  return (
    <div className="clip-choice">
      <Check label="Also make a short clip" checked={on} onChange={onChange} />
      <p>
        {able
          ? 'Films you both just before each photo, no sound'
          : 'This browser can’t make one, but the other one may film you both'}
      </p>
    </div>
  );
}
