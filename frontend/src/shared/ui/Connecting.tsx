/** Shown while a direct room link is being restored. */
export function Connecting({ title = 'LDR Game Collection', onLeave }: { title?: string; onLeave?: () => void }) {
  return (
    <div className="page">
      <header className="topbar">
        <span className="wordmark">{title}</span>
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
