import { useDialog } from '../../../../shared/lib/useDialog';
import type { Half } from '../messages';
import './ideas.css';

interface Props {
  halves: Half[];
  nameOf: (id: string) => string;
  onClose: () => void;
}

/** What each of them was acting out, now that the photos are taken. */
export function HalvesDialog({ halves, nameOf, onClose }: Props) {
  const ref = useDialog();
  return (
    <dialog ref={ref} className="booth-dialog" aria-labelledby="halves-title" onCancel={onClose}>
      <h2 id="halves-title">What was going on?</h2>
      <ol className="booth-dialog-main halves">
        {halves.map(({ photo, cues }) => (
          <li key={photo}>
            <h3>Photo {photo + 1}</h3>
            {Object.entries(cues)
              .sort()
              .map(([id, cue]) => (
                <p key={id}>
                  <span>{nameOf(id)}</span> {cue}
                </p>
              ))}
          </li>
        ))}
      </ol>
      <button type="button" className="button primary" onClick={onClose}>
        Done
      </button>
    </dialog>
  );
}
