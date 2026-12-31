/** Where every key belongs to what has the focus: a question, a panel or a dialogue. */
const PANELS = '[role="dialog"], [role="alertdialog"], dialog, .color-panel';
const PRESSES = [' ', 'Enter'];
const ARROWS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

/** Whether a key pressed here is for what has the focus, so that the game or the space behind must leave it alone. */
export function keyTaken(key: string, target: EventTarget | null) {
  const element = (target ?? {}) as Partial<HTMLInputElement>;
  const page = element.ownerDocument;
  // Nothing has the focus, but a question may still be waiting for an answer.
  if (page && target === page.body) return !!page.querySelector('[role="alertdialog"]');
  if (element.isContentEditable || element.closest?.(PANELS) || element.getAttribute?.('role') === 'slider')
    return true;
  const press = PRESSES.includes(key);
  switch (element.tagName) {
    case 'TEXTAREA':
    case 'SELECT':
      return true;
    case 'INPUT':
      if (element.type === 'radio') return press || ARROWS.includes(key);
      return element.type === 'checkbox' ? press : true;
    case 'BUTTON':
    case 'A':
    case 'SUMMARY':
      return press;
    default:
      return false;
  }
}
