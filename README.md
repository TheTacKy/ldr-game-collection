# photobooth

Take a photo strip together, even when you're apart.

**So far:** create a room, invite friends by link, wait in the lobby until everyone is ready, then a countdown. Each person still photographs their own camera; combining everyone into one picture comes next. After that, pick your best photos and download the strip. Layouts run from a single shot to 3 × 3, plus the classic strip of four. The booth takes two more photos than the layout needs. You can keep your real background or swap it for a plain colour.

## Run it

Needs Node 22.12 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:5173 and allow the camera.

| Command | What it does |
|---|---|
| `npm run dev` | Runs the site (5173) and the room server (3001) |
| `npm test` | Runs all tests |
| `npm run typecheck` | Checks types |
| `npm run build` | Builds both for production |

## Layout

- `frontend/` React and TypeScript, built with Vite
- `backend/` Node.js room server. Hosts open a room with a title, a size (two people or 2+) and an optional password. A shared camera never touches it. Friends join with the invite link, and photos start once everybody is ready. Rooms live in memory and close when the host leaves, or after five minutes without them

Photos stay in the browser tab and are never uploaded. The background cut-out also runs on your device, using [MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/image_segmenter) and its selfie segmentation model (Apache 2.0).
