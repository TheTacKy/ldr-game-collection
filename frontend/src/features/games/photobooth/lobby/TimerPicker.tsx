const TIMERS = [3, 5, 10] as const;

interface Props {
  seconds: number;
  onChange: (seconds: number) => void;
}

/** How long to count down before every photo. */
export function TimerPicker({ seconds, onChange }: Props) {
  return (
    <fieldset className="options timer">
      <legend className="sr-only">Timer</legend>
      <span aria-hidden="true">Timer</span>
      {TIMERS.map((n) => (
        <label className="choice" key={n}>
          <input type="radio" name="timer" checked={seconds === n} onChange={() => onChange(n)} />
          <span>
            {n} s<span className="sr-only">econds</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
