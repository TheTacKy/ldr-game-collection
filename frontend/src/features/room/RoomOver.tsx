import { TopBar } from '../../shared/ui/TopBar';
import type { Ending } from './roomLine';

const MESSAGES: Record<Ending, string> = {
  closed: 'This room has closed',
  removed: 'You were removed from this room',
  replaced: 'This room is open in another tab',
};

/** Takes the place of the space or the game once there is no room to be in. */
export function RoomOver({ ending, onNew }: { ending: Ending; onNew: () => void }) {
  return (
    <div className="page">
      <TopBar />
      <main className="notice">
        <div role="alert">
          <h1>{MESSAGES[ending]}</h1>
          {ending !== 'replaced' && (
            <button type="button" className="button primary big" onClick={onNew}>
              Create a new room
            </button>
          )}
        </div>
      </main>
    </div>
  );
}
