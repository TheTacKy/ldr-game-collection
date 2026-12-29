import { createHmac } from 'node:crypto';

interface IceServer {
  urls: string[];
  username?: string;
  credential?: string;
}
/** Longer than any evening. */
export const RELAY_MS = 12 * 60 * 60 * 1000;

/**
 * How two homes find each other. When a network blocks direct video, a relay
 * (TURN) passes it on. Most accept a password made from a shared secret, which
 * runs out, so that nobody can keep using ours.
 */
export function iceServers(env: Record<string, string | undefined>, now: number): IceServer[] {
  const { TURN_URLS = '', TURN_SECRET, TURN_USERNAME, TURN_PASSWORD } = env;
  const servers: IceServer[] = [{ urls: ['stun:stun.l.google.com:19302'] }];
  const urls = TURN_URLS.split(',').flatMap((url) => url.trim() || []);
  if (!urls.length) return servers;
  if (TURN_SECRET) {
    const username = String(Math.floor((now + RELAY_MS) / 1000));
    servers.push({ urls, username, credential: createHmac('sha1', TURN_SECRET).update(username).digest('base64') });
  } else if (TURN_USERNAME && TURN_PASSWORD) {
    servers.push({ urls, username: TURN_USERNAME, credential: TURN_PASSWORD });
  }
  return servers;
}
