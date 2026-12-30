import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Problem } from '../../shared/lib/api';
import { useDialog } from '../../shared/lib/useDialog';
import { OPTIONS, type Extra, type Part as LookPart } from '../avatar/look';
import type { Camera } from '../camera/useCamera';
import type { SavedAvatar } from '../closet/closet';
import type { Closet } from '../closet/useCloset';
import { Accessories } from './Accessories';
import { Choices } from './Choices';
import { refit } from './extras';
import { Faces } from './Faces';
import { Part } from './Part';
import { Preview } from './Preview';
import { randomLook } from './random';
import { Tabs } from './Tabs';

const TABS = [
  { id: 'skin', name: 'Skin' },
  { id: 'hair', name: 'Hair' },
  { id: 'face', name: 'Face' },
  { id: 'clothes', name: 'Clothes' },
  { id: 'extras', name: 'Accessories' },
  { id: 'own', name: 'Your face' },
] as const;
type Tab = (typeof TABS)[number]['id'];

interface Props {
  title: string;
  /** What to begin with. Its id is the one it's saved under. */
  start: SavedAvatar;
  closet: Closet;
  camera: Camera;
  onSaved: (avatar: SavedAvatar) => void;
  onClose: () => void;
}

/** The menu for making an avatar or changing a saved one. Nothing changes until it's saved. */
export function Customize({ title, start, closet, camera, onSaved, onClose }: Props) {
  const ref = useDialog();
  const [{ look, face }, setDraft] = useState(start);
  const [tab, setTab] = useState<Tab>('skin');
  const [active, setActive] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  useEffect(() => ref.current?.querySelector<HTMLElement>('[role=tab][aria-selected=true]')?.focus(), [ref]);

  const wear = (id: string | null) =>
    setDraft((old) => {
      const ownFace = id !== null,
        extras = ownFace === old.look.ownFace ? old.look.extras : refit(old.look.extras, ownFace);
      return { ...old, face: id, look: { ...old.look, extras, ownFace } };
    });
  const pick = (part: LookPart) => (id: string) => setDraft((old) => ({ ...old, look: { ...old.look, [part]: id } }));
  const setExtras = (extras: readonly Extra[]) => setDraft((old) => ({ ...old, look: { ...old.look, extras } }));
  const place = (id: string | null) => {
    setActive(id);
    if (id) setTab('extras');
  };
  async function save() {
    if (busy) return;
    setBusy(true);
    setProblem('');
    const avatar = { id: start.id, look, face };
    try {
      await closet.saveAvatar(avatar);
      onSaved(avatar);
    } catch (error) {
      setProblem(error instanceof Problem ? error.message : 'Your avatar couldn’t be saved. Try again.');
      setBusy(false);
    }
  }

  const drawn = { ...look, ownFace: false, extras: [] };
  const choices = (legend: string, part: LookPart, of?: 'clothes') => (
    <Choices
      legend={legend}
      options={OPTIONS[part]}
      value={look[part]}
      onPick={pick(part)}
      draw={(id) => <Part look={{ ...drawn, [part]: id }} of={of} />}
    />
  );
  const covered = look.ownFace && (
    <p className="covered">
      Your own face covers this.
      <button type="button" className="button small" onClick={() => wear(null)}>
        Use the drawn face
      </button>
    </p>
  );
  // On the body, because inside a form, Enter would send that form.
  return createPortal(
    <dialog
      ref={ref}
      className="account customize"
      aria-labelledby="customize-title"
      onCancel={onClose}
      onKeyDown={(e) => e.stopPropagation()} // Arrow keys would make them walk about in the room behind.
    >
      <h2 id="customize-title">{title}</h2>
      <Preview
        look={look}
        picture={closet.faces.find((saved) => saved.id === face)?.picture ?? null}
        active={tab === 'extras' ? active : null}
        onActive={place}
        onExtras={setExtras}
      />
      <Tabs label="What to change" tabs={TABS} open={tab} onOpen={setTab}>
        {tab === 'skin' && choices('Skin', 'skin')}
        {tab === 'hair' && (
          <>
            {covered}
            {choices('Hair', 'hair')}
            {look.hair !== 'none' && choices('Hair colour', 'hairColour')}
          </>
        )}
        {tab === 'face' && (
          <>
            {covered}
            {choices('Face', 'face')}
          </>
        )}
        {tab === 'clothes' && (
          <>
            {choices('Top', 'top', 'clothes')}
            {choices('Top colour', 'topColour')}
            {look.top === 'dress' ? (
              <p className="hint">A dress is worn without trousers, shorts or a skirt.</p>
            ) : (
              choices('Bottoms', 'bottom', 'clothes')
            )}
            {look.top === 'overalls' && <p className="hint">Overalls are one colour from top to bottom.</p>}
            {look.top !== 'dress' && look.top !== 'overalls' && choices('Bottoms colour', 'bottomColour')}
          </>
        )}
        {tab === 'extras' && <Accessories look={look} active={active} onActive={setActive} onExtras={setExtras} />}
        {tab === 'own' && (
          <Faces
            closet={closet}
            camera={camera}
            drawn={drawn}
            worn={face}
            onWear={wear}
            onGone={(id) => id === face && wear(null)}
          />
        )}
      </Tabs>
      <div className="customize-end">
        <button
          type="button"
          className="button"
          onClick={() => setDraft((old) => ({ ...old, look: randomLook(old.look) }))}
        >
          Randomize
        </button>
        {problem && (
          <p className="problem" role="alert">
            {problem}
          </p>
        )}
        <button type="button" className="button" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="button primary" disabled={busy} onClick={save}>
          Save
        </button>
      </div>
    </dialog>,
    document.body,
  );
}
