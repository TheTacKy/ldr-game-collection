/** Saves the open card on this device, or lets it go again. The other person isn't told. */
export function Heart({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button type="button" className="card-heart" aria-label="Save this card" aria-pressed={on} onClick={onToggle}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 20.5C5.5 15.8 3 12.4 3 8.9 3 6.2 5.1 4.2 7.6 4.2c1.8 0 3.4 1 4.4 2.7 1-1.7 2.6-2.7 4.4-2.7C18.9 4.2 21 6.2 21 8.9c0 3.5-2.5 6.9-9 11.6Z" />
      </svg>
    </button>
  );
}
