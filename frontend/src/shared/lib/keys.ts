/** Where every key belongs to what has the focus: a question, a panel or a dialogue. */
const PANELS = '[role="dialog"], [role="alertdialog"], dialog, .color-panel';
const PRESSES = [' ', 'Enter'];
const MOVES = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown'];

/** Whether a key pressed here is for what has the focus, so that the game or the space behind must leave it alone. */
export function keyTaken(key: string, target: EventTarget | null) {
  const element = (target ?? {}) as Partial<HTMLInputElement>;
  const page = element.ownerDocument;
  // A question comes first, wherever the focus is.
  if (page?.querySelector('[role="alertdialog"]')) return true;
  // The focus is still on the button of an open panel, or nowhere after a click on the panel.
  if (element.getAttribute?.('aria-expanded') === 'true') return true;
  if (page && target === page.body) return !!page.querySelector('.volume-panel');
  if (element.isContentEditable || element.closest?.(PANELS) || element.getAttribute?.('role') === 'slider')
    return true;
  const press = PRESSES.includes(key);
  switch (element.tagName) {
    case 'TEXTAREA':
    case 'SELECT':
      return true;
    case 'INPUT':
      if (element.type === 'radio') return press || MOVES.includes(key);
      return element.type === 'checkbox' ? press : true;
    case 'BUTTON':
    case 'A':
    case 'SUMMARY':
      return press;
    default:
      return false;
  }
}
