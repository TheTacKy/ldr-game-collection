/** Where the head goes in the middle square of the camera's picture, as shares of its width. */
export const FACE = { x: 0.5, y: 0.47, rx: 0.25, ry: 0.33 };
/** The finished picture, with room around it for the outline. */
export const FACE_WIDTH = 192;
export const FACE_HEIGHT = Math.round((FACE_WIDTH * FACE.ry) / FACE.rx);
export const FACE_LINE = 4;
