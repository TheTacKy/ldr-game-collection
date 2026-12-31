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
// Strict Mode and multiple previews can request the same picture at once.
const faceRequests = new Map<string, Promise<Blob>>();
function accountFace(owner: string, id: string) {
  const key = `${owner}:${id}`;
  const pending = faceRequests.get(key);
  if (pending) return pending;
  const request = onServer.loadFace(id).finally(() => faceRequests.delete(key));
  faceRequests.set(key, request);
  return request;
}

export interface Face {
  id: string;
  /** Null while it's still on its way from the account. */
  picture: Blob | null;
  /** Kept in their account, and not only in this browser. */
  inAccount: boolean;
}

/** The selected face takes priority; other account photos are needed only in the picker. */
export function facesToLoad(
  faces: readonly Face[],
  chosen: string | null,
  showAll: boolean,
  accountIds: readonly string[],
) {
  const pending = new Set(faces.filter((face) => face.inAccount && !face.picture).map((face) => face.id));
  return [...new Set([...(chosen ? [chosen] : []), ...(showAll ? accountIds : [])])].filter((id) => pending.has(id));
}
/** Start each request independently, so a retry on one face cannot hold up the others. */
export const startFaceLoads = (ids: readonly string[], load: (id: string) => Promise<void>) =>
  Promise.all(ids.map(load));
/** Account metadata can be shown early, but editing waits for the local shelf. */
export const isClosetReady = (owner: string, contents: { owner: string; localReady: boolean }) =>
  !!owner && contents.owner === owner && contents.localReady;
interface Offer {
  avatars: number;
  faces: number;
  /** These are what didn't fit. */
  full?: boolean;
}
interface Contents {
  owner: string;
  /** The browser's shelf has been merged, so edits can safely begin. */
  localReady: boolean;
  avatars: readonly SavedAvatar[];
  faces: readonly Face[];
  chosen: string | null;
  /** A guest's things in this browser, which this account hasn't been asked about yet. */
  offer: Offer | null;
}
const NOTHING: Contents = { owner: '', localReady: false, avatars: [], faces: [], chosen: null, offer: null };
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
export function useCloset(known: boolean, account: Account | null, showAll = false) {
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
    async (of: string, signedIn: Account | null, live: () => boolean) => {
      const current = () => live() && now.current.owner === of;
      if (!signedIn) {
        const mine = await drawer.read(of);
        if (current()) setContents({ ...mine, owner: of, localReady: true, faces: fromShelf(mine.faces), offer: null });
        return;
      }
      // Account avatars are already in the account response. Show them immediately while
      // the browser's local shelf and optional guest offer load in parallel.
      const there = signedIn.faces.map((id) => ({ id, picture: null, inAccount: true }));
      setContents({
        owner: of,
        localReady: false,
        avatars: signedIn.avatars,
        faces: there,
        chosen: signedIn.avatar,
        offer: null,
      });
      const mineRead = drawer.read(of);
      const guestRead = drawer.read(GUEST);
      const mine = await mineRead;
      if (!current()) return;
      const here = fromShelf(mine.faces.filter(({ id }) => !signedIn.faces.includes(id)));
      update(of, (old) => ({
        ...old,
        localReady: true,
        faces: [...old.faces.filter((face) => !here.some(({ id }) => id === face.id)), ...here],
      }));
      const guest = await guestRead;
      if (current()) update(of, (old) => ({ ...old, offer: offerOf(guest, of) }));
    },
    [now, update],
  );
  useEffect(() => {
    let live = true;
    if (owner) void load(owner, now.current.account, () => live);
    return () => {
      live = false;
    };
  }, [owner, load, now]);

  // Load the chosen face first. Fetch the rest only while the picker is visible.
  const chosenFace = contents.avatars.find(({ id }) => id === contents.chosen)?.face ?? null;
  useEffect(() => {
    if (!owner || !account || contents.owner !== owner) return;
    let live = true;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const ids = facesToLoad(now.current.contents.faces, chosenFace, showAll, account.faces);
    const fetchFace = async (id: string, tries: number): Promise<void> => {
      try {
        const picture = await accountFace(owner, id);
        if (live)
          update(owner, (old) => ({ ...old, faces: old.faces.map((f) => (f.id === id ? { ...f, picture } : f)) }));
      } catch {
        if (!live || tries <= 1) return;
        await new Promise<void>((resolve) => {
          const timer = setTimeout(() => {
            timers.delete(timer);
            resolve();
          }, RETRY_MS);
          timers.add(timer);
        });
        if (live) await fetchFace(id, tries - 1);
      }
    };
    // The selected face starts first, but its retries never block other previews.
    void startFaceLoads(ids, (id) => fetchFace(id, TRIES));
    return () => {
      live = false;
      timers.forEach(clearTimeout);
    };
  }, [owner, account, contents.owner, chosenFace, showAll, now, update]);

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
      /** The current person's shelf has finished loading. */
      ready: isClosetReady(owner, contents),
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
    [actions, contents, account, owner],
  );
}
export type Closet = ReturnType<typeof useCloset>;
