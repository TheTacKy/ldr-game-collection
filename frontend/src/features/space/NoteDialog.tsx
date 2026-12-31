import { useDialog } from '../../shared/lib/useDialog';
import type { News } from '../room/room';

interface Props {
  notes: News['notes'];
  /** Our connection is down, so the server couldn't hear that they've been read. */
  lost: boolean;
  onClose: () => void;
}

/** What the other person left at the end of a game. It comes back after a reload, until it's closed. */
export function NoteDialog({ notes, lost, onClose }: Props) {
  const ref = useDialog();
  return (
    <dialog
      ref={ref}
      className="account"
      aria-labelledby="note-title"
      onCancel={(e) => {
        // The server takes it away, so that nothing is gone before it knows.
        e.preventDefault();
        if (!lost) onClose();
      }}
      // The arrow keys would walk around behind it.
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className="account-choices">
        <h2 id="note-title">A note from {notes[0]!.from}</h2>
        <div className="note-text">
          {notes.map(({ text }, i) => (
            <p key={i}>{text}</p>
          ))}
        </div>
        <p className="hint">It’s gone once you close it.</p>
        <button type="button" className="button primary big" disabled={lost} onClick={onClose}>
          Close
        </button>
      </div>
    </dialog>
  );
}
