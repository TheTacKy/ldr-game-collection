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
          Video, sound and photos go from one of you to the other. We never store them. If your networks block that, a
          relay passes them on, still encrypted.
        </li>
        <li>
          Charades only records replays, and the photobooth only films a short clip, if you both choose it. They have no
          sound, a sign shows while it happens, and they stay in each of your browsers, never on our server. Replays go
          when either of you stops them, plays again or goes back. A clip goes with its photos.
        </li>
        <li>
          If your avatar wears your own face, the cut-out picture goes straight to the other person too. Avatars and
          faces you save stay in this browser until you delete them{accounts ? ', unless you have an account' : ''}.
        </li>
        <li>
          Names, looks, answers, notes and drawings stay in our server’s memory while you play, and go when the room
          closes. Question cards you save stay in this browser until you remove them.
        </li>
        {accounts && (
          <li>
            An account keeps your username, a scrambled password, your name and your saved avatars on our server. A
            picture of your face only goes there if you choose “Save to my account”. Deleting a face, or your account,
            deletes it from our server for good.
          </li>
        )}
        {accounts && (
          <li>
            Your account also counts which prompts have come up in games, so that new ones come first. It never keeps
            your answers, and you can clear it from “Your account”.
          </li>
        )}
        {accounts && (
          <li>
            Faces you don’t save to your account stay in this browser after you sign out. The site doesn’t show them to
            anybody else, but on a shared computer it’s best to delete them first.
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
