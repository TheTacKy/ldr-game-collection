import { useState } from 'react';
import { Problem } from '../../shared/lib/api';
import { useDialog } from '../../shared/lib/useDialog';
import { Check } from '../../shared/ui/Check';
import type { Closet } from './useCloset';

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** Asks once, after signing in, what should happen to the things made here as a guest. */
export function OfferDialog({ closet }: { closet: Closet }) {
  const ref = useDialog();
  const { avatars, faces, full } = closet.offer ?? { avatars: 0, faces: 0 };
  const [withFaces, setWithFaces] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const what = [avatars && count(avatars, 'avatar'), faces && count(faces, 'face')].filter(Boolean).join(' and ');

  async function add() {
    if (busy) return;
    setBusy(true);
    setProblem('');
    try {
      await closet.takeOffer(withFaces);
    } catch (error) {
      setProblem(error instanceof Problem ? error.message : 'Not everything could be added. Try again.');
    }
    setBusy(false);
  }
  const decline = () => void closet.declineOffer();
  if (full)
    return (
      <dialog ref={ref} className="account" aria-labelledby="offer-title" onCancel={decline}>
        <div className="account-choices">
          <h2 id="offer-title">Not everything fit</h2>
          <p>
            Your account can hold 8 avatars and 8 faces, so {what} stayed in this browser. You’ll find them there when
            you’re signed out.
          </p>
          <button type="button" className="button primary big" onClick={decline}>
            OK
          </button>
        </div>
      </dialog>
    );
  return (
    <dialog ref={ref} className="account" aria-labelledby="offer-title" onCancel={decline}>
      <div className="account-choices">
        <h2 id="offer-title">Add these to your account?</h2>
        <p>
          There {avatars + faces === 1 ? 'is' : 'are'} {what} in this browser, made without an account. Avatars you add
          are there on any laptop.
        </p>
        {faces > 0 && (
          <>
            <Check label="Also save the faces to my account" checked={withFaces} onChange={setWithFaces} />
            <p className="hint">
              {withFaces
                ? 'We’ll keep the cut-out pictures of your face on our server, where nobody else can open them. You can delete each one at any time.'
                : 'The pictures of your face stay in this browser, and don’t go to our server.'}
            </p>
          </>
        )}
        {problem && (
          <p className="problem" role="alert">
            {problem}
          </p>
        )}
        <button type="button" className="button primary big" disabled={busy} onClick={add}>
          Add them
        </button>
        <button type="button" className="button big" disabled={busy} onClick={decline}>
          Not now
        </button>
      </div>
    </dialog>
  );
}
