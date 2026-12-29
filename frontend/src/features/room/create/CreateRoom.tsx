import { useEffect, useRef, useState, type FormEvent, type RefObject } from 'react';
import { createRoom, leaveRoom, RoomProblem, TITLE_MAX, type Room } from '../room';

export const ROOM_FORM = 'room-form';

interface Props {
  /** The title so far. It outlives this form, so leaving and returning loses nothing. */
  draft: RefObject<string>;
  onCreated: (room: Room) => void;
  onValid: (valid: boolean) => void;
}

export function CreateRoom({ draft, onCreated, onValid }: Props) {
  const [title, setTitle] = useState(draft.current);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<RoomProblem | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const liveRef = useRef(true);
  const name = title.trim();
  const valid = !busy && !!name;

  useEffect(() => {
    draft.current = title;
  }, [draft, title]);
  useEffect(() => {
    onValid(valid);
  }, [valid, onValid]);
  useEffect(() => {
    liveRef.current = true;
    titleRef.current?.focus({ preventScroll: true });
    return () => {
      liveRef.current = false;
    };
  }, []);

  function show(found: RoomProblem) {
    setProblem(found);
    if (found.field) titleRef.current?.focus();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!name) return show(new RoomProblem('Add a title.', 'title'));
    setProblem(null);
    setBusy(true);
    try {
      const room = await createRoom(name);
      if (liveRef.current) onCreated(room);
      else leaveRoom(room); // They left while it was being made, so close it again.
    } catch (error) {
      if (!liveRef.current) return;
      setBusy(false);
      show(error instanceof RoomProblem ? error : new RoomProblem('The room couldn’t be created. Try again.'));
    }
  }

  return (
    <form id={ROOM_FORM} onSubmit={submit} noValidate>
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
          aria-invalid={problem?.field === 'title'}
          aria-describedby={problem ? 'room-problem' : undefined}
        />
        {problem && (
          <p id="room-problem" className="problem" role="alert">
            {problem.message}
          </p>
        )}
      </div>
      <button type="submit" className="button primary big" disabled={busy}>
        {busy ? 'Creating room…' : 'Create room'}
      </button>
    </form>
  );
}
