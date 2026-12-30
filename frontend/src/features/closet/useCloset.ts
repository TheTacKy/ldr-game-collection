import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLatest } from '../../shared/lib/useLatest';
import type { Account } from '../account/useAccount';
import { onServer } from './account';
import {
  BASIC,
  dropAvatar,
  dropFace,
  EMPTY,
  fullOf,
  MAX_KEPT,
  newId,
  putAvatar,
  putFace,
  undress,
  whatFits,
  whatStays,
  type SavedAvatar,
  type SavedFace,
  type Shelf,
} from './closet';
import { browserStorage, Drawer } from './drawer';

const GUEST = 'guest';
/** For a face that didn't arrive. */
const TRIES = 4;
const RETRY_MS = 3000;
const drawer = new Drawer(browserStorage());

export interface Face {
  id: string;
  /** Null while it's still on its way from the account. */
  picture: Blob | null;
  /** Kept in their account, and not only in this browser. */
  inAccount: boolean;
}
interface Offer {
  avatars: number;
  faces: number;
  /** These are what didn't fit. */
  full?: boolean;
}
interface Contents {
  owner: string;
  avatars: readonly SavedAvatar[];
  faces: readonly Face[];
  chosen: string | null;
  /** A guest's things in this browser, which this account hasn't been asked about yet. */
  offer: Offer | null;
}
const NOTHING: Contents = { owner: '', avatars: [], faces: [], chosen: null, offer: null };
const fromShelf = (faces: readonly SavedFace[]): Face[] => faces.map((face) => ({ ...face, inAccount: false }));

function offerOf(guest: Shelf, account: string) {
  const { avatars, faces, offered } = guest;
  if (offered.includes(account) || avatars.length + faces.length === 0) return null;
  return { avatars: avatars.length, faces: faces.length };
}

/**
 * Somebody's avatars and faces. A guest's stay in this browser. With an account, avatars are kept on the
 * server, and each face stays in this browser until its owner asks for it to be kept there too.
 */
export function useCloset(known: boolean, account: Account | null) {
  const owner = known ? (account?.id ?? GUEST) : '';
  const [kept, setContents] = useState<Contents>(NOTHING);
  // Checked while drawing, so that nobody sees the last person's things, even for a moment.
  const contents = kept.owner === owner ? kept : NOTHING;
  const now = useLatest({ owner, contents, account });

  /** Changes what is shown, unless somebody else has signed in or out meanwhile. */
  const update = useCallback(
    (of: string, step: (old: Contents) => Contents) =>
      setContents((old) => (old.owner === of && now.current.owner === of ? step(old) : old)),
    [now],
  );
  const load = useCallback(
    async (of: string, signedIn: Account | null) => {
      const mine = await drawer.read(of);
      if (now.current.owner !== of) return;
      if (!signedIn) return setContents({ ...mine, owner: of, faces: fromShelf(mine.faces), offer: null });
      const offer = offerOf(await drawer.read(GUEST), of);
      if (now.current.owner !== of) return;
      const here = fromShelf(mine.faces.filter(({ id }) => !signedIn.faces.includes(id)));
      const there = signedIn.faces.map((id) => ({ id, picture: null, inAccount: true }));
      setContents({
        owner: of,
        avatars: signedIn.avatars,
        faces: [...there, ...here],
        chosen: signedIn.avatar,
        offer,
      });
      const fetchFace = (id: string, tries: number): Promise<void> =>
        onServer.loadFace(id).then(
          (picture) =>
            update(of, (old) => ({ ...old, faces: old.faces.map((f) => (f.id === id ? { ...f, picture } : f)) })),
          () => {
            if (tries > 1 && now.current.owner === of) setTimeout(() => void fetchFace(id, tries - 1), RETRY_MS);
          },
        );
      for (const id of signedIn.faces) void fetchFace(id, TRIES);
    },
    [now, update],
  );
  useEffect(() => {
    if (owner) void load(owner, now.current.account);
  }, [owner, load, now]);

  const actions = useMemo(() => {
    const me = () => {
      const { owner: of, account: mine } = now.current;
      return { of, signedIn: !!mine };
    };
    return {
      async saveAvatar(avatar: SavedAvatar) {
        const { of, signedIn } = me();
        if (signedIn) await onServer.saveAvatar(avatar);
        else await drawer.change(of, (shelf) => putAvatar(shelf, avatar));
        update(of, (old) => ({ ...old, avatars: putAvatar({ ...EMPTY, avatars: old.avatars }, avatar).avatars }));
      },
      async removeAvatar(id: string) {
        const { of, signedIn } = me();
        if (signedIn) await onServer.removeAvatar(id);
        else await drawer.change(of, (shelf) => dropAvatar(shelf, id));
        update(of, (old) => ({
          ...old,
          avatars: old.avatars.filter((avatar) => avatar.id !== id),
          chosen: old.chosen === id ? null : old.chosen,
        }));
      },
      /** Keeps a new face in this browser, and gives back its id. */
      async addFace(picture: Blob) {
        const { of } = me(),
          face = { id: newId(), picture };
        if (now.current.contents.faces.length >= MAX_KEPT) throw fullOf('faces');
        await drawer.change(of, (shelf) => putFace(shelf, face));
        update(of, (old) => ({ ...old, faces: [...old.faces, { ...face, inAccount: false }] }));
        return face.id;
      },
      /** Moves a face from this browser to their account, because they asked for it. */
      async keepFace(id: string) {
        const { of } = me(),
          picture = now.current.contents.faces.find((face) => face.id === id)?.picture;
        if (!picture) return;
        await onServer.saveFace({ id, picture });
        await drawer.change(of, (shelf) => dropFace(shelf, id));
        update(of, (old) => ({
          ...old,
          faces: old.faces.map((face) => (face.id === id ? { ...face, inAccount: true } : face)),
        }));
      },
      /** Everywhere it is kept. Avatars that wore it get their drawn face back. */
      async removeFace(id: string) {
        const { of, signedIn } = me();
        if (signedIn) await onServer.removeFace(id);
        await drawer.change(of, (shelf) => dropFace(shelf, id));
        update(of, (old) => ({
          ...old,
          avatars: undress(old.avatars, id),
          faces: old.faces.filter((face) => face.id !== id),
        }));
      },
      /** The avatar they entered with. An account remembers it by itself. */
      choose(id: string) {
        const { of, signedIn } = me();
        if (!signedIn) void drawer.change(of, (shelf) => ({ ...shelf, chosen: id }));
        update(of, (old) => ({ ...old, chosen: id }));
      },

      /** Asked once. The things stay where they are. */
      async declineOffer() {
        const { of } = me();
        update(of, (old) => ({ ...old, offer: null }));
        await drawer.change(GUEST, (shelf) => ({ ...shelf, offered: [...shelf.offered, of] }));
      },
      /**
       * Moves a guest's things to the account. Their faces only go to the server if they agreed to that, and
       * otherwise to this account's own shelf in this browser.
       */
      async takeOffer(withFaces: boolean) {
        const { of } = me(),
          guest = await drawer.read(GUEST),
          { avatars, faces } = whatFits(guest, now.current.contents);
        for (const face of faces) {
          if (withFaces) await onServer.saveFace(face);
          else await drawer.change(of, (shelf) => putFace(shelf, face));
          const added = { ...face, inAccount: withFaces };
          update(of, (old) => ({ ...old, faces: [...old.faces.filter((f) => f.id !== face.id), added] }));
        }
        for (const avatar of avatars) {
          await onServer.saveAvatar(avatar);
          update(of, (old) => ({ ...old, avatars: [...old.avatars.filter((a) => a.id !== avatar.id), avatar] }));
        }
        const { avatars: more, faces: others } = await drawer.change(GUEST, (shelf) => ({
          ...whatStays(shelf, { avatars, faces }),
          offered: [...shelf.offered, of],
        }));
        const left = more.length + others.length ? { avatars: more.length, faces: others.length, full: true } : null;
        const moved = avatars.some(({ id }) => id === guest.chosen) ? guest.chosen : null;
        update(of, (old) => ({ ...old, chosen: old.chosen ?? moved, offer: left }));
      },
      /** What a deleted account still had in this browser. */
      forget: (id: string) => drawer.clear(id),
    };
  }, [now, update]);

  return useMemo(
    () => ({
      ...actions,
      avatars: contents.avatars,
      faces: contents.faces,
      chosen: contents.chosen,
      offer: contents.offer,
      signedIn: !!account,
      /** False once this browser has refused to store something. */
      lasts: drawer.lasts,
      /** Everybody's basic ones, and then their own. */
      all: [...BASIC, ...contents.avatars],
    }),
    [actions, contents, account],
  );
}
export type Closet = ReturnType<typeof useCloset>;
