export type Field = 'name' | 'username' | 'password' | null;
/** Something to tell the person about. `field` names the input to fix, if there is one. */
export class Problem extends Error {
  constructor(
    message: string,
    readonly field: Field = null,
    readonly status = 0,
  ) {
    super(message);
  }
}

interface Request {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  path: string;
  /** A room key. */
  key?: string;
  /** A Blob is sent as the picture it is, and anything else as JSON. */
  body?: object;
  /** What to give back. */
  answer?: 'picture';
  keepalive?: boolean;
}

/** Asks the server for something. `failed` says what didn't happen, for when there's no better explanation. */
export async function ask<T>(
  failed: string,
  { method, path, key, body, answer: wanted, keepalive }: Request,
): Promise<T> {
  const picture = body instanceof Blob;
  let res: Response, answer: { error?: string; field?: Field } | null;
  try {
    res = await fetch(`/api${path}`, {
      method,
      keepalive,
      body: picture ? body : body && JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
      headers: {
        ...(body && { 'content-type': picture ? body.type : 'application/json' }),
        ...(key && { authorization: `Bearer ${key}` }),
      },
    });
    if (res.ok && wanted === 'picture') return (await res.blob()) as T;
    answer = res.status === 204 ? null : await res.json();
  } catch {
    throw new Problem(`${failed} Check your connection, then try again.`);
  }
  if (!res.ok) throw new Problem(answer?.error ?? `${failed} Try again.`, answer?.field, res.status);
  return answer as T;
}
