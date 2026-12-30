import { useState } from 'react';
import { Problem } from '../../shared/lib/api';
import { ConfirmButton } from '../../shared/ui/ConfirmButton';
import type { Camera } from '../camera/useCamera';
import { BASIC, fullOf, isBasic, MAX_KEPT, newId, type SavedAvatar } from '../closet/closet';
import type { Closet } from '../closet/useCloset';
import { Customize } from './Customize';
import { describe } from './describe';
import { Dressed } from './Dressed';

interface Props {
  closet: Closet;
  camera: Camera;
  picked: SavedAvatar;
  onPick: (id: string) => void;
  /** After making or changing one. It has also been picked. */
  onSaved?: (avatar: SavedAvatar) => void;
}

/** Everybody's basic avatars, their own saved ones, and a + for making another. */
export function AvatarPicker({ closet, camera, picked, onPick, onSaved }: Props) {
  const [editing, setEditing] = useState<{ title: string; start: SavedAvatar } | null>(null);
  const [problem, setProblem] = useState('');

  function choose(id: string) {
    setProblem('');
    onPick(id);
  }
  function add() {
    if (closet.avatars.length >= MAX_KEPT) return setProblem(fullOf('avatars').message);
    setProblem('');
    setEditing({ title: 'Make a new avatar', start: { ...BASIC[0]!, id: newId() } });
  }
  async function remove() {
    setProblem('');
    try {
      await closet.removeAvatar(picked.id);
      onPick(BASIC[0]!.id);
    } catch (error) {
      setProblem(error instanceof Problem ? error.message : 'Your avatar couldn’t be deleted. Try again.');
    }
  }
  return (
    <div className="picker">
      <fieldset className="options avatars">
        <legend>Pick an avatar</legend>
        {closet.all.map(({ id, look, face }) => (
          <label className="choice" key={id} title={describe(look)}>
            <input
              type="radio"
              name="avatar"
              value={id}
              aria-label={describe(look)}
              checked={picked.id === id}
              onChange={() => choose(id)}
            />
            <span>
              <Dressed still look={look} picture={closet.faces.find((saved) => saved.id === face)?.picture} />
            </span>
          </label>
        ))}
        <button type="button" className="add" aria-label="Make a new avatar" title="Make a new avatar" onClick={add}>
          <span aria-hidden="true">+</span>
        </button>
      </fieldset>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
      {!isBasic(picked.id) && (
        <div className="actions">
          <button
            type="button"
            className="button small"
            onClick={() => setEditing({ title: 'Change your avatar', start: picked })}
          >
            Edit
          </button>
          <ConfirmButton key={picked.id} label="Delete" confirm="Delete it for good?" onConfirm={() => void remove()} />
        </div>
      )}
      {!closet.lasts && (
        <p className="hint">
          This browser doesn’t store anything, so what you make here is gone once you close the page.
        </p>
      )}
      {editing && (
        <Customize
          {...editing}
          closet={closet}
          camera={camera}
          onSaved={(avatar) => {
            setEditing(null);
            choose(avatar.id);
            onSaved?.(avatar);
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
