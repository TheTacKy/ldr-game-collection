/** A problem worth telling the person about. `field` names the input to fix, if there is one. */
export class RoomError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly field: 'name' | 'username' | 'password' | null = null,
  ) {
    super(message);
  }
}
export const closed = () => new RoomError(404, 'This room is closed.');
