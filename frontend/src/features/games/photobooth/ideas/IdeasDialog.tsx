import { useDialog } from '../../../../shared/lib/useDialog';
import { Check } from '../../../../shared/ui/Check';
import type { SharedRoom } from '../../../room/useRoom';
import { PackPicker, type ChoiceState } from '../../packs/PackPicker';
import './ideas.css';

interface Props {
  choice: ChoiceState;
  /** Whether they want an idea for every photo. */
  prompts: boolean;
  play: SharedRoom['play'];
  onClose: () => void;
}

/** What to act out in the photos. Both can change it, and see each other's changes. */
export function IdeasDialog({ choice, prompts, play, onClose }: Props) {
  const ref = useDialog();
  return (
    <dialog ref={ref} className="booth-dialog" aria-labelledby="ideas-title" onCancel={onClose}>
      <h2 id="ideas-title">Ideas for your photos</h2>
      <div className="booth-dialog-main">
        <div className="ideas-on">
          <Check
            label="Show an idea for every photo"
            checked={prompts}
            onChange={(on) => play({ type: 'prompts', on })}
          />
        </div>
        {prompts && <PackPicker choice={choice} play={play} />}
      </div>
      <button type="button" className="button primary" onClick={onClose}>
        Done
      </button>
    </dialog>
  );
}
