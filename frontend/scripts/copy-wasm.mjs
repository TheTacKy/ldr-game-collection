// Serves MediaPipe's runtime from our own site instead of a third-party CDN.
import { cpSync, mkdirSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const from = join(dirname(createRequire(import.meta.url).resolve('@mediapipe/tasks-vision')), 'wasm');
const to = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'wasm');
mkdirSync(to, { recursive: true });
for (const file of readdirSync(from)) if (file.startsWith('vision_')) cpSync(join(from, file), join(to, file));
