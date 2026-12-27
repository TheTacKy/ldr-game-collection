import { useEffect, useRef, useState, type FormEvent, type RefObject } from 'react';
import {
  changeRoom,
  createRoom,
  leaveRoom,
  RoomProblem,
  SIZES,
  TITLE_MAX,
  type Room,
  type RoomSize,
} from '../lib/room';
import { SizeIcon } from './SizeIcon';

export interface Draft {
  size: RoomSize;
  title: string;
}
export const EMPTY_DRAFT: Draft = { size: 2, title: '' };
export const ROOM_FORM = 'room-form';

interface Props {
  /** Outlives this form, so going back up and returning loses nothing. */
  draft: RefObject<Draft>;
  /** The room, once there is one. The same form then changes it. */
  made: Room | null;
  /** Whether friends are already in the room. */
  company: boolean;
  onCreated: (room: Room) => void;
  onValid: (valid: boolean) => void;
}

export function CreateRoom({ draft, made, company, onCreated, onValid }: Props) {
  const [size, setSize] = useState(draft.current.size);
  const [title, setTitle] = useState(draft.current.title);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<RoomProblem | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const liveRef = useRef(true);
  const name = title.trim();
  const changed = !made || name !== made.title || size !== made.size;
  const valid = !busy && !!name && !(size === 1 && company);

  useEffect(() => {
    draft.current = { size, title };
  }, [draft, size, title]);
  useEffect(() => {
    onValid(valid);
  }, [valid, onValid]);
  useEffect(() => {
    liveRef.current = true;
    if (!made) titleRef.current?.focus({ preventScroll: true });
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
    if (made && !changed) return onCreated(made);
    if (!name) return show(new RoomProblem('Add a title.', 'title'));
    if (size === 1 && company) return show(new RoomProblem('Friends are already here.'));
    // Nobody joins a shared camera, so it has no room on the server.
    if (size === 1) return onCreated({ title: name, size, host: true });
    const seat = made?.seat;
    setProblem(null);
    setBusy(true);
    try {
      const room = await (made && seat ? changeRoom(made, seat, name, size) : createRoom(name, size));
      if (liveRef.current || seat)
        onCreated(room); // A change still counts if they've moved on.
      else leaveRoom(room); // They left while it was being made, so close it again.
    } catch (error) {
      if (!liveRef.current) return;
      setBusy(false);
      show(error instanceof RoomProblem ? error : new RoomProblem('The room couldn’t be created. Try again.'));
    }
  }

  const titleWrong = problem?.field === 'title';
  const action = !made
    ? busy
      ? 'Creating room…'
      : 'Create room'
    : busy
      ? 'Saving…'
      : changed
        ? 'Save changes'
        : 'Continue';
  return (
    <form id={ROOM_FORM} onSubmit={submit} noValidate>
      <h1>Create your room</h1>
      <fieldset className="sizes" disabled={busy}>
        <legend className="sr-only">Who’s taking photos</legend>
        {SIZES.map(({ size: value, name: label }) => (
          <label className="choice" key={value}>
            <input
              type="radio"
              name="size"
              checked={size === value}
              onChange={() => {
                setSize(value);
                setProblem(null);
              }}
            />
            <span>
              <SizeIcon size={value} />
              {label}
            </span>
          </label>
        ))}
      </fieldset>
      <div className="field">
        <label htmlFor="room-title">Title</label>
        <input
          id="room-title"
          ref={titleRef}
          value={title}
          maxLength={TITLE_MAX}
          autoComplete="off"
          onChange={(e) => setTitle(e.target.value)}
          aria-invalid={titleWrong}
          aria-describedby={problem ? 'room-problem' : undefined}
        />
        {problem && (
          <p id="room-problem" className="problem" role="alert">
            {problem.message}
          </p>
        )}
      </div>
      <button type="submit" className="button primary big" disabled={busy}>
        {action}
      </button>
    </form>
  );
}
