import type { IncomingMessage } from 'node:http';
import type { Accounts } from '../accounts/accounts.js';
import { MAX_PICTURE } from '../accounts/schema.js';
import { RoomError } from '../rooms/errors.js';
import { tokenOf } from './account.js';
import type { Handler } from './server.js';

interface Tools {
  readJson: (req: IncomingMessage) => Promise<unknown>;
  readBody: (req: IncomingMessage, max: number) => Promise<Buffer>;
  /** Refuses visitors who ask too often. */
  admit: (req: IncomingMessage) => void;
}
const PICTURE = /^image\/(png|webp)$/;
/** Their face is for them alone: nobody else may keep a copy, show it inside another site, or read it as a page. */
const PRIVATE = {
  'cache-control': 'private, no-store',
  'x-content-type-options': 'nosniff',
  'cross-origin-resource-policy': 'same-origin',
  'content-security-policy': "default-src 'none'; sandbox",
};

/** Saved avatars, and the faces somebody asked us to keep. Always those of whoever is signed in. */
export function closetRoutes(
  accounts: Accounts | null,
  { readJson, readBody, admit }: Tools,
): [path: RegExp, methods: Record<string, Handler>][] {
  if (!accounts) return [];
  const { closet } = accounts;
  const owner = (req: IncomingMessage) => {
    admit(req);
    return accounts.owner(tokenOf(req));
  };
  return [
    [
      /^\/api\/account\/avatars\/([0-9a-f]{32})$/,
      {
        PUT: async (req, id) => {
          const me = owner(req);
          closet.saveAvatar(me, id, await readJson(req));
          return [204];
        },
        DELETE: async (req, id) => {
          closet.removeAvatar(owner(req), id);
          return [204];
        },
      },
    ],
    [
      /^\/api\/account\/faces\/([0-9a-f]{32})$/,
      {
        GET: async (req, id, res) => {
          const face = closet.face(owner(req), id);
          if (!face) throw new RoomError(404, 'That face isn’t here any more.');
          for (const [name, value] of Object.entries({ ...PRIVATE, 'content-type': face.type }))
            res.setHeader(name, value);
          return [200, face.picture];
        },
        PUT: async (req, id) => {
          const me = owner(req);
          // Like JSON, another site can't send these types without asking first.
          if (!PICTURE.test(req.headers['content-type'] ?? '')) throw new RoomError(415, 'Send a PNG or WebP picture.');
          closet.saveFace(me, id, await readBody(req, MAX_PICTURE));
          return [204];
        },
        DELETE: async (req, id) => {
          closet.removeFace(owner(req), id);
          return [204];
        },
      },
    ],
  ];
}
