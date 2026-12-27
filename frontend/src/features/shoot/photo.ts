import type { Cutout } from '../scene/cutout/cutout';
import { drawColumns, grabSquare, makeCanvas, toBlob } from '../../shared/lib/draw';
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
): Promise<Blob> {
  const layers = arrange(
    scene,
    people.filter((id) => photos.has(id)),
  );
  const open = () => Promise.all(layers.map((layer) => createImageBitmap(photos.get(layer.id)!)));
  if (cutout && layers.some((l) => l.cut)) {
    const pictures = await open(),
      size = Math.max(...pictures.map((p) => p.width));
    try {
      return await cutout.photo(
        layers.map((l, i) => ({ ...l, picture: pictures[i]! })),
        scene.background,
        size,
      );
    } catch {
      /* Side by side is better than no photo. */
    }
  }
  const pictures = await open(),
    canvas = makeCanvas(Math.max(...pictures.map((p) => p.width)));
  drawColumns(
    canvas,
    pictures.map((image) => ({ image, width: image.width, height: image.height })),
  );
  pictures.forEach((p) => p.close());
  return toBlob(canvas);
}
