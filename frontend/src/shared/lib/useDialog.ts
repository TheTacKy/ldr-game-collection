import { useLayoutEffect, useRef } from 'react';

/** A dialog that is open for as long as it's on the page. Tab stays inside, and afterwards the focus goes back. */
export function useDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  // In a layout effect, because the browser can't give the focus back once the dialog is off the page.
  useLayoutEffect(() => {
    const dialog = ref.current!,
      before = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (before instanceof HTMLElement && before.isConnected) before.focus();
    };
  }, []);
  return ref;
}
