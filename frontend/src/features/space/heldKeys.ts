const ARROWS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

/** Text fields use the arrow keys themselves. */
function isTyping(target: EventTarget | null) {
  const { tagName, isContentEditable } = (target ?? {}) as Partial<HTMLElement>;
  return isContentEditable || /^(input|textarea|select)$/i.test(tagName ?? '');
}

/** Which arrow keys are down right now. */
export class HeldKeys {
  private held = new Set<string>();
  readonly down: ReadonlySet<string> = this.held;
  private listening = new AbortController();

  constructor(target: EventTarget, changed: () => void = () => undefined) {
    const { signal } = this.listening;
    const on = (type: string, handler: (event: KeyboardEvent) => void) =>
      target.addEventListener(type, handler as (event: Event) => void, { signal });
    on('keydown', (event) => {
      if (!ARROWS.has(event.key) || event.altKey || event.ctrlKey || event.metaKey || isTyping(event.target)) return;
      event.preventDefault(); // The page would scroll as well.
      const size = this.held.size;
      this.held.add(event.key);
      if (this.held.size !== size) changed();
    });
    on('keyup', (event) => {
      if (this.held.delete(event.key)) changed();
    });
    // In another window, letting go of a key is never heard.
    on('blur', () => {
      if (!this.held.size) return;
      this.held.clear();
      changed();
    });
  }

  close() {
    this.listening.abort();
    if (!this.held.size) return;
    this.held.clear();
  }
}
