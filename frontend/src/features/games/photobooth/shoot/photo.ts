import type { Cutout } from '../scene/cutout/cutout';
import { drawColumns, grabSquare, makeCanvas, toBlob } from '../../../../shared/lib/draw';
import { arrange, type Scene } from '../scene/scene';

const MAX_PHOTO = 1200;

/** One person's own camera, square and at full quality. */
export async function takePhoto(video: HTMLVideoElement): Promise<Blob> {
  const size = Math.min(MAX_PHOTO, video.videoWidth, video.videoHeight);
  if (!size) throw new Error('No picture from the camera');
  const picture = await grabSquare(video, size),
    canvas = makeCanvas(size);
  canvas.getContext('2d')!.drawImage(picture, 0, 0);
  picture.close();
  return toBlob(canvas);
}

/** Puts everybody's photo of the same moment into one picture. */
export async function combine(
  photos: Map<string, Blob>,
  people: readonly string[],
  scene: Scene,
  cutout: Cutout | null,
  /** Whether it's no use without one of them. */
  needsAll = false,
): Promise<Blob> {
  const layers = arrange(
    scene,
    people.filter((id) => photos.has(id)),
  );
  // A friend's photo that can't be read, or is larger than any camera here takes, is left out, so it doesn't cost everybody the whole set.
  const open = async () => {
    const opened = await Promise.all(
      layers.map(async (layer) => {
        const picture = await createImageBitmap(photos.get(layer.id)!).catch(() => null);
        if (!picture || picture.width > MAX_PHOTO) return picture?.close() ?? null;
        return { ...layer, picture };
      }),
    );
    const readable = opened.filter((layer) => layer !== null);
    if (readable.length < (needsAll ? people.length : 1)) throw new Error('No photo could be read');
    return { readable, size: Math.max(...readable.map((l) => l.picture.width)) };
  };
  if (cutout && layers.some((l) => l.cut)) {
    const { readable, size } = await open();
    try {
      return await cutout.photo(readable, scene.background, size);
    } catch {
      /* Side by side is better than no photo. */
    }
  }
  const { readable, size } = await open(),
    canvas = makeCanvas(size);
  drawColumns(
    canvas,
    readable.map(({ picture: image }) => ({ image, width: image.width, height: image.height })),
  );
  readable.forEach((l) => l.picture.close());
  return toBlob(canvas);
}
