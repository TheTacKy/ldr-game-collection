import { useCallback, useEffect, useState } from 'react';
import { ask } from '../../shared/lib/api';
import type { Profile } from '../room/room';

export interface Account {
  username: string;
  name: string | null;
  avatar: string | null;
}
export interface Login {
  username: string;
  password: string;
}

/** Who is signed in, if anybody. Everything works without an account. */
export function useAccount() {
  /** False where the server has nowhere to keep accounts, and until it has said that it does. */
  const [available, setAvailable] = useState(false);
  const [account, setAccount] = useState<Account | null>(null);
  useEffect(() => {
    let live = true;
    ask<{ available: boolean; account: Account | null }>('', { method: 'GET', path: '/account' }).then(
      (found) => {
        if (!live) return;
        setAvailable(found.available);
        setAccount(found.account);
      },
      () => undefined, // Guests don't need it.
    );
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
  const remember = useCallback(({ name, avatar }: Profile) => {
    setAccount((now) => now && { ...now, name, avatar: avatar === 'face' ? now.avatar : avatar });
    ask('', { method: 'PUT', path: '/account/look', body: { name, avatar } }).catch(() => undefined);
  }, []);
  return { available, account, signUp, signIn, signOut, remove, remember };
}
export type AccountHandle = ReturnType<typeof useAccount>;
