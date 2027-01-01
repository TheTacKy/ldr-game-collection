const NOTE_MAX = 300;

interface Props {
  sent: boolean;
  /** The other person has left one. What it says comes later. */
  theirs: boolean;
  /** They have started one, and not left it yet. */
  theyWrite: boolean;
  theirName: string;
  draft: string;
  onDraft: (text: string) => void;
  onSend: () => void;
}

/** One last note each, to read back in the space. */
export function NoteForm({ sent, theirs, theyWrite, theirName, draft, onDraft, onSend }: Props) {
  return (
    <div className="note-form">
      {!sent && (
        <>
          <label htmlFor="last-note">Leave {theirName} a last note</label>
          <textarea
            id="last-note"
            rows={3}
            maxLength={NOTE_MAX}
            value={draft}
            aria-describedby="last-note-hint"
            onChange={(e) => onDraft(e.target.value)}
          />
          <div className="note-form-end">
            <p id="last-note-hint" className="game-note">
              It opens once you’re both back in the lobby. {draft.length} of {NOTE_MAX}
            </p>
            <button type="button" className="button" disabled={!draft.trim()} onClick={onSend}>
              Leave note
            </button>
          </div>
        </>
      )}
      <p role="status">
        {sent && `Your note is waiting for ${theirName}. `}
        {theirs && `${theirName} has left you a note. Go back to the lobby together to open it.`}
        {theyWrite && `${theirName} is writing you a note…`}
      </p>
    </div>
  );
}
