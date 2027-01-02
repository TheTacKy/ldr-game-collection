import { Logo } from './Logo';

/** Shown while a direct room link is being restored. */
export function Connecting({ title, onLeave }: { title?: string; onLeave?: () => void }) {
  return (
    <div className="page">
      <header className="topbar">
        <Logo title={title} />
        {onLeave && (
          <button type="button" className="button small" onClick={onLeave}>
            Leave
          </button>
        )}
      </header>
      <main className="startup-status" role="status">
        Connecting to the room…
      </main>
    </div>
  );
}
