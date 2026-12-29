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

  constructor(target: EventTarget) {
    const { signal } = this.listening;
    const on = (type: string, handler: (event: KeyboardEvent) => void) =>
      target.addEventListener(type, handler as (event: Event) => void, { signal });
    on('keydown', (event) => {
      if (!ARROWS.has(event.key) || event.altKey || event.ctrlKey || event.metaKey || isTyping(event.target)) return;
      event.preventDefault(); // The page would scroll as well.
      this.held.add(event.key);
    });
    on('keyup', (event) => this.held.delete(event.key));
    // In another window, letting go of a key is never heard.
    on('blur', () => this.held.clear());
  }

  close() {
    this.listening.abort();
    this.held.clear();
  }
}
