import type { Booth } from '../../messages';
import './retake.css';

interface Props {
  retake: NonNullable<Booth['retake']>;
  me: string;
  /** The other person's name. */
  other: string;
  /** Why it can't be taken right now, or nothing. */
  problem: string;
  onYes: () => void;
  onNo: () => void;
}

/** One of them wants to take a photo again. It doesn't take the focus, because they may be typing. */
export function RetakeToast({ retake, me, other, problem, onYes, onNo }: Props) {
  const mine = retake.by === me,
    photo = `photo ${retake.index + 1}`;
  return (
    <section className="toast retake-toast" aria-label="Retake a photo">
      <div role="status">
        <p className="toast-title">
          {mine ? `Asking ${other} to retake ${photo}` : `${other} wants to retake ${photo}`}
        </p>
        {problem && <p>{problem}</p>}
      </div>
      <div className="toast-actions">
        <button type="button" className="button" onClick={onNo}>
          {mine ? 'Cancel' : 'Not now'}
        </button>
        {!mine && (
          <button type="button" className="button primary" disabled={!!problem} onClick={onYes}>
            OK
          </button>
        )}
      </div>
    </section>
  );
}
