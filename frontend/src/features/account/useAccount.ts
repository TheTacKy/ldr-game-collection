import { useCallback, useEffect, useRef, useState } from 'react';
import { ask } from '../../shared/lib/api';
import type { SavedAvatar } from '../closet/closet';

export interface Account {
  /** Never used again, unlike a username, so what belongs to it in this browser is kept under this. */
  id: string;
  username: string;
  name: string | null;
  /** The avatar they last entered with: a saved one or a basic one. */
  avatar: string | null;
  avatars: SavedAvatar[];
  /** The faces they asked us to keep. */
  faces: string[];
}
export interface Login {
  username: string;
  password: string;
}

/** Who is signed in, if anybody. Everything works without an account. */
export function useAccount(initial?: { available: boolean; known: boolean; account: Account | null }) {
  /** False where the server has nowhere to keep accounts, and until it has said that it does. */
  const [available, setAvailable] = useState(initial?.available ?? false);
  /** Whether we know by now if somebody is signed in. */
  const [known, setKnown] = useState(initial?.known ?? false);
  const [account, setAccount] = useState<Account | null>(initial?.account ?? null);
  const version = useRef(0);
  useEffect(() => {
    let live = true;
    const requested = version.current;
    ask<{ available: boolean; account: Account | null }>('', { method: 'GET', path: '/account' })
      .then(
        (found) => {
          if (!live || version.current !== requested) return;
          setAvailable(found.available);
          setAccount(found.account);
        },
        () => undefined, // Guests don't need it.
      )
      .finally(() => live && setKnown(true));
    return () => {
      live = false;
    };
  }, []);

  const signUp = useCallback(async (login: Login) => {
    const next = await ask<Account>('You couldn’t sign up.', { method: 'POST', path: '/account', body: login });
    version.current++;
    setAccount(next);
  }, []);
  const signIn = useCallback(async (login: Login) => {
    const next = await ask<Account>('You couldn’t sign in.', { method: 'POST', path: '/account/session', body: login });
    version.current++;
    setAccount(next);
  }, []);
  const signOut = useCallback(async () => {
    await ask('You couldn’t sign out.', { method: 'DELETE', path: '/account/session' });
    version.current++;
    setAccount(null);
  }, []);
  const remove = useCallback(async () => {
    await ask('Your account couldn’t be deleted.', { method: 'DELETE', path: '/account' });
    version.current++;
    setAccount(null);
  }, []);
  const forgetSeen = useCallback(
    () => ask<void>('That couldn’t be cleared.', { method: 'DELETE', path: '/account/seen' }),
    [],
  );
  /** Keeps how they entered a room, for next time. */
  const remember = useCallback((name: string, avatar: string) => {
    version.current++;
    setAccount((now) => now && { ...now, name, avatar });
    ask('', { method: 'PUT', path: '/account/look', body: { name, avatar } }).catch(() => undefined);
  }, []);
  return { available, known, account, signUp, signIn, signOut, remove, forgetSeen, remember };
}
export type AccountHandle = ReturnType<typeof useAccount>;
