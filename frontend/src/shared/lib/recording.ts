/** Whether this browser can record a canvas, which is how every clip is made. */
export const canRecord = () =>
  typeof MediaRecorder !== 'undefined' &&
  typeof HTMLCanvasElement !== 'undefined' &&
  'captureStream' in HTMLCanvasElement.prototype;

/** What a downloaded clip is called. `number` is for a game that makes several. */
export const clipName = (game: string, type: string, number?: number) =>
  `${game}-clip${number === undefined ? '' : `-${number}`}.${type.startsWith('video/mp4') ? 'mp4' : 'webm'}`;
