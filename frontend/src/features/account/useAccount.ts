import { useCallback, useEffect, useState } from 'react';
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
export function useAccount() {
  /** False where the server has nowhere to keep accounts, and until it has said that it does. */
  const [available, setAvailable] = useState(false);
  /** Whether we know by now if somebody is signed in. */
  const [known, setKnown] = useState(false);
  const [account, setAccount] = useState<Account | null>(null);
  useEffect(() => {
    let live = true;
    ask<{ available: boolean; account: Account | null }>('', { method: 'GET', path: '/account' })
      .then(
        (found) => {
          if (!live) return;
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

  const signUp = useCallback(
    async (login: Login) =>
      setAccount(await ask('You couldn’t sign up.', { method: 'POST', path: '/account', body: login })),
    [],
  );
  const signIn = useCallback(
    async (login: Login) =>
      setAccount(await ask('You couldn’t sign in.', { method: 'POST', path: '/account/session', body: login })),
    [],
  );
  const signOut = useCallback(async () => {
    await ask('You couldn’t sign out.', { method: 'DELETE', path: '/account/session' });
    setAccount(null);
  }, []);
  const remove = useCallback(async () => {
    await ask('Your account couldn’t be deleted.', { method: 'DELETE', path: '/account' });
    setAccount(null);
  }, []);
  /** Keeps how they entered a room, for next time. */
  const remember = useCallback((name: string, avatar: string) => {
    setAccount((now) => now && { ...now, name, avatar });
    ask('', { method: 'PUT', path: '/account/look', body: { name, avatar } }).catch(() => undefined);
  }, []);
  return { available, known, account, signUp, signIn, signOut, remove, remember };
}
export type AccountHandle = ReturnType<typeof useAccount>;
