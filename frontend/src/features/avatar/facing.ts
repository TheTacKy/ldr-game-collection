/** Units a second. Slower than this across says nothing about where somebody is going. */
const SURE = 40;

/** Which way somebody looks: the way they are going, or as before when that is only up or down. */
export const facing = (wasLeft: boolean, across: number): boolean => (Math.abs(across) < SURE ? wasLeft : across < 0);
