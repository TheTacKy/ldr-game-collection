import { useEffect, useRef, useState, type FormEvent } from 'react';
import { TopBar } from '../../../shared/ui/TopBar';
import { TITLE_MAX } from '../room';

interface Props {
  /** The title so far, when coming back to change it. */
  draft: string;
  /** What the server didn't like about that title. */
  problem: string;
  onContinue: (title: string) => void;
  onLeave: () => void;
}

/** Only the person who sends the link sees this. The room is made once they enter it. */
export function Create({ draft, problem: found, onContinue, onLeave }: Props) {
  const [title, setTitle] = useState(draft);
  const [problem, setProblem] = useState(found);
  const titleRef = useRef<HTMLInputElement>(null);
  useEffect(() => titleRef.current?.focus({ preventScroll: true }), []);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (title.trim()) return onContinue(title.trim());
    setProblem('Add a title.');
    titleRef.current?.focus();
  }

  return (
    <div className="page">
      <TopBar onLeave={onLeave} />
      <main className="room-main">
        <form className="room" onSubmit={submit} noValidate>
          <h1>Create your room</h1>
          <div className="field">
            <label htmlFor="room-title">Title</label>
            <input
              id="room-title"
              ref={titleRef}
              value={title}
              maxLength={TITLE_MAX}
              autoComplete="off"
              onChange={(e) => setTitle(e.target.value)}
              aria-invalid={!!problem}
              aria-describedby={problem ? 'room-problem' : undefined}
            />
            {problem && (
              <p id="room-problem" className="problem" role="alert">
                {problem}
              </p>
            )}
          </div>
          <button type="submit" className="button primary big">
            Continue
          </button>
        </form>
      </main>
    </div>
  );
}
