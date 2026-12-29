import type { IncomingMessage, ServerResponse } from 'node:http';
import { SESSION_MS, type Accounts } from '../accounts/accounts.js';
import { RoomError } from '../rooms/errors.js';
import { readProfile } from '../rooms/input.js';
import type { Handler } from './server.js';

const COOKIE = 'ldr-session';
const tokenOf = (req: IncomingMessage) =>
  new RegExp(`(?:^|;\\s*)${COOKIE}=([\\w-]+)`).exec(req.headers.cookie ?? '')?.[1];

interface Tools {
  readJson: (req: IncomingMessage) => Promise<unknown>;
  /** Refuses visitors who try too often. */
  admit: (req: IncomingMessage) => void;
  /** The site is served over HTTPS, so the cookie must be too. */
  secure: boolean;
}

/** Signing up, in and out. Without `accounts` there is nowhere to keep them, and the site hides all of it. */
export function accountRoutes(
  accounts: Accounts | null,
  { readJson, admit, secure }: Tools,
): [path: RegExp, methods: Record<string, Handler>][] {
  const status: Handler = async (req) => [200, { available: !!accounts, account: accounts?.who(tokenOf(req)) ?? null }];
  if (!accounts) return [[/^\/api\/account$/, { GET: status, POST: async () => [404, { error: 'Not found' }] }]];

  const setCookie = (res: ServerResponse, token: string, seconds: number) =>
    res.setHeader(
      'set-cookie',
      `${COOKIE}=${token}; Path=/api; HttpOnly; SameSite=Lax; Max-Age=${seconds}${secure ? '; Secure' : ''}`,
    );
  /** `step` gives back a new session. */
  const enter =
    (code: number, step: (input: unknown) => ReturnType<Accounts['signIn']>): Handler =>
    async (req, _, res) => {
      admit(req);
      const { token, account } = await step(await readJson(req));
      setCookie(res, token, SESSION_MS / 1000);
      return [code, account];
    };
  return [
    [
      /^\/api\/account$/,
      {
        GET: status,
        POST: enter(201, (input) => accounts.signUp(input)),
        DELETE: async (req, _, res) => {
          accounts.remove(tokenOf(req));
          setCookie(res, '', 0);
          return [204];
        },
      },
    ],
    [
      /^\/api\/account\/session$/,
      {
        POST: enter(200, (input) => accounts.signIn(input)),
        DELETE: async (req, _, res) => {
          accounts.signOut(tokenOf(req));
          setCookie(res, '', 0);
          return [204];
        },
      },
    ],
    [
      /^\/api\/account\/look$/,
      {
        PUT: async (req) => {
          const look = readProfile(await readJson(req));
          if (!accounts.remember(tokenOf(req), look)) throw new RoomError(401, 'Sign in first.');
          return [204];
        },
      },
    ],
  ];
}
