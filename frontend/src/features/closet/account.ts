import { ask } from '../../shared/lib/api';
import type { SavedAvatar, SavedFace } from './closet';

/** The closet that an account has on the server, for use on any laptop. */
export const onServer = {
  saveAvatar: ({ id, look, face }: SavedAvatar) =>
    ask('Your avatar couldn’t be saved.', {
      method: 'PUT',
      path: `/account/avatars/${id}`,
      body: { look, face },
    }),
  removeAvatar: (id: string) =>
    ask('Your avatar couldn’t be deleted.', { method: 'DELETE', path: `/account/avatars/${id}` }),
  loadFace: (id: string) =>
    ask<Blob>('That face couldn’t be loaded.', { method: 'GET', path: `/account/faces/${id}`, answer: 'picture' }),
  /** Only ever called after they have agreed to it. */
  saveFace: ({ id, picture }: SavedFace) =>
    ask('Your face couldn’t be saved to your account.', {
      method: 'PUT',
      path: `/account/faces/${id}`,
      body: picture,
    }),
  removeFace: (id: string) => ask('That face couldn’t be deleted.', { method: 'DELETE', path: `/account/faces/${id}` }),
};
