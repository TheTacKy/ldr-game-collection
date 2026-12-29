import { useEffect, useRef } from 'react';

/** What happens to everything they share, in plain words. */
export function Privacy({ accounts, onClose }: { accounts: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog ref={ref} className="account privacy" aria-labelledby="privacy-title" onCancel={onClose}>
      <div className="account-top">
        <h2 id="privacy-title">Privacy</h2>
        <button type="button" className="button small" onClick={onClose}>
          Close
        </button>
      </div>
      <ul>
        <li>
          Video, sound, photos and your own face go from one of you to the other. We never store them. If your networks
          block that, a relay passes them on, still encrypted.
        </li>
        <li>Names, answers and drawings stay in our server’s memory while you play, and go when the room closes.</li>
        {accounts && (
          <li>
            An account keeps your username, a scrambled password, and your name and avatar. You can delete it at any
            time.
          </li>
        )}
        <li>
          Cutting you out of the background happens on your own device. The tool that does it, Google’s MediaPipe, sends
          Google usage statistics, but not pictures.
        </li>
        <li>To find a route between you, your browser also contacts a Google server, which sees your IP address.</li>
      </ul>
    </dialog>
  );
}
