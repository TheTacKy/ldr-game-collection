import { useEffect, useState } from 'react';
import { Problem } from '../../shared/lib/api';
import { ConfirmButton } from '../../shared/ui/ConfirmButton';
import type { Look } from '../avatar/look';
import { FaceMaker } from '../avatar/FaceMaker';
import { useFaceUrl } from '../avatar/useFaceUrl';
import type { Camera } from '../camera/useCamera';
import { fullOf, MAX_KEPT } from '../closet/closet';
import type { Closet, Face } from '../closet/useCloset';
import { Part } from './Part';

interface Props {
  closet: Closet;
  camera: Camera;
  /** How they look without their own face. */
  drawn: Look;
  /** The saved face being worn, or null for the drawn one. */
  worn: string | null;
  onWear: (id: string | null) => void;
  /** It's gone, so the avatar being made can't wear it either. */
  onGone: (id: string) => void;
}

const Picture = ({ face }: { face: Face }) => {
  const url = useFaceUrl(face.picture);
  return url ? <img src={url} alt="" /> : null;
};

/** What deleting a face does to the avatars that wear it. */
const wornBy = (count: number) =>
  count === 0
    ? ''
    : count === 1
      ? 'One saved avatar wears this face. If you delete it, that avatar gets its drawn face back.'
      : `${count} saved avatars wear this face. If you delete it, they get their drawn faces back.`;

/** The drawn face, everybody's own saved ones, and making another. */
export function Faces({ closet, camera, drawn, worn, onWear, onGone }: Props) {
  const [making, setMaking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const { borrow, giveBack } = camera;
  // The camera is on only while a face is being made.
  useEffect(() => {
    if (making) return giveBack;
  }, [making, giveBack]);
  const face = closet.faces.find(({ id }) => id === worn);
  const elsewhere = !!worn && !face;

  async function attempt(step: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    setProblem('');
    try {
      await step();
    } catch (error) {
      setProblem(error instanceof Problem ? error.message : 'That didn’t work. Try again.');
    }
    setBusy(false);
  }
  function make() {
    if (closet.faces.length >= MAX_KEPT) return setProblem(fullOf('faces').message);
    setProblem('');
    setMaking(true);
    borrow();
  }
  const done = (picture: Blob) =>
    attempt(async () => {
      const id = await closet.addFace(picture);
      setMaking(false);
      onWear(id);
    });
  const remove = (id: string) =>
    attempt(async () => {
      await closet.removeFace(id);
      onGone(id);
    });
  const message = problem && (
    <p className="problem" role="alert">
      {problem}
    </p>
  );

  if (making)
    return (
      <div className="face-making">
        <FaceMaker camera={{ ...camera, start: borrow }} onFace={(picture) => void done(picture)} />
        {message}
        <button type="button" className="text-button" onClick={() => setMaking(false)}>
          Back to your faces
        </button>
      </div>
    );
  return (
    <>
      <fieldset className="options parts faces">
        <legend>Your face</legend>
        <label className="choice">
          <input type="radio" name="own-face" checked={!worn} onChange={() => onWear(null)} />
          <span className="part">
            <Part look={drawn} />
          </span>
          <small>Drawn</small>
        </label>
        {closet.faces.map((saved, i) => (
          <label className="choice" key={saved.id}>
            <input type="radio" name="own-face" checked={worn === saved.id} onChange={() => onWear(saved.id)} />
            <span className="part">
              <Picture face={saved} />
            </span>
            <small>Face {i + 1}</small>
          </label>
        ))}
        <button type="button" className="add" aria-label="Make a new face" title="Make a new face" onClick={make}>
          <span aria-hidden="true">+</span>
        </button>
      </fieldset>
      {message}
      {elsewhere && (
        <p>
          The face this avatar wears isn’t in this browser. It’s only where you made it. Pick another one here, or make
          a new one.
        </p>
      )}
      {!face && !elsewhere && <p className="hint">Press + to turn a picture of your face into your avatar’s head.</p>}
      {face && (
        <div className="face-notes">
          {face.inAccount ? (
            <p>This face is saved to your account, so you can use it on any laptop.</p>
          ) : closet.signedIn ? (
            <>
              <p>
                This face is only in this browser. If you save it to your account, we keep this cut-out picture of your
                face on our server, so you can use it on any laptop. Nobody else can open it there, and you can delete
                it here at any time.
              </p>
              <button
                type="button"
                className="button"
                disabled={busy || !face.picture}
                onClick={() => attempt(() => closet.keepFace(face.id))}
              >
                Save to my account
              </button>
            </>
          ) : (
            <p>This face is only in this browser. It never goes to our server.</p>
          )}
          <p>{wornBy(closet.avatars.filter((avatar) => avatar.face === face.id).length)}</p>
          <ConfirmButton
            key={face.id}
            label="Delete this face"
            confirm="Delete it for good?"
            onConfirm={() => void remove(face.id)}
          />
        </div>
      )}
    </>
  );
}
