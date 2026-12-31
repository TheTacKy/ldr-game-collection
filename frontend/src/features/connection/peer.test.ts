import { expect, it, vi } from 'vitest';
import { Peer } from './peer';

function withSender() {
  const parameters = { encodings: [{}] };
  const sender = {
    replaceTrack: vi.fn(async () => undefined),
    getParameters: vi.fn(() => parameters),
    setParameters: vi.fn(async () => undefined),
  };
  const peer = Object.create(Peer.prototype) as Peer;
  Object.assign(peer, { sender });
  return { peer, sender, parameters };
}

it('limits a video sender when the camera is enabled after connection', async () => {
  const { peer, sender, parameters } = withSender();
  peer.setCamera({} as MediaStreamTrack);
  await Promise.resolve();
  expect(sender.setParameters).toHaveBeenCalledWith(parameters);
  expect(parameters.encodings[0]).toMatchObject({ maxBitrate: 1_500_000, scaleResolutionDownBy: 1.5 });
});

it('does not apply limits for a camera that has already been turned off', async () => {
  const { peer, sender } = withSender();
  peer.setCamera({} as MediaStreamTrack);
  peer.setCamera(null);
  await Promise.resolve();
  expect(sender.setParameters).not.toHaveBeenCalled();
});
