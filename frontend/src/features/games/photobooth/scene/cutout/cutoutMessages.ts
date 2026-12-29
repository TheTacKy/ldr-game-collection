import type { Layer } from '../scene';

export interface PictureLayer extends Layer {
  picture: ImageBitmap;
}
export type Work =
  | { type: 'load' }
  | { type: 'face'; picture: ImageBitmap }
  | { type: 'live' | 'photo'; layers: PictureLayer[]; background: string; size: number };
export type CutoutRequest = Work & { id: number };
export interface CutoutReply {
  id: number;
  frame?: ImageBitmap;
  blob?: Blob;
  error?: string;
}
/** The error when no face fills the outline. */
export const NOBODY = 'nobody';
