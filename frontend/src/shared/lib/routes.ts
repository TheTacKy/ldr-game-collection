/** Home is `/`, making a room is `/room`, and an open room is `/room/<code>`. */
export const HOME = '/';
export const NEW_ROOM = '/room';
export const roomPath = (code: string) => `${NEW_ROOM}/${code}`;
export const inviteLink = (code: string) => location.origin + roomPath(code);

export const isRoom = (path = location.pathname) => path === NEW_ROOM || path.startsWith(`${NEW_ROOM}/`);
/** The room code in an address, if there is one. */
export const codeIn = (path = location.pathname) => /^\/room\/([^/]+)\/?$/.exec(path)?.[1] ?? null;
