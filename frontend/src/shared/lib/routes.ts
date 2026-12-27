/** Home is `/`, making a room is `/booth`, and an open room is `/booth/<code>`. */
export const HOME = '/';
export const NEW_ROOM = '/booth';
export const roomPath = (code: string) => `${NEW_ROOM}/${code}`;
export const inviteLink = (code: string) => location.origin + roomPath(code);

export const isBooth = (path = location.pathname) => path === NEW_ROOM || path.startsWith(`${NEW_ROOM}/`);
/** The room code in an address, if there is one. */
export const codeIn = (path = location.pathname) => /^\/booth\/([^/]+)\/?$/.exec(path)?.[1] ?? null;
