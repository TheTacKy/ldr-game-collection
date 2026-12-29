# LDR Game Collection

A website where two people in a long-distance relationship can spend an evening together on video.

Make a room and send its link, such as `/room/7k2m9xq4hd`. You each type a name, pick an avatar, and arrive in a shared space where you see each other and can walk around. When you both stand on the same game, it starts after three seconds.

The first game is a photobooth. You appear next to each other in one live picture, in one of your real rooms or on a plain colour. Once you are both ready, one countdown fires both cameras at the same moment. Pick the best photos together, then download the strip and all the photos. Six more games are marked as coming soon.

There is no sound yet, so call each other alongside it.

## Run it

Needs Node 22.12 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:5173 and allow the camera.

| Command             | What it does                                    |
| ------------------- | ----------------------------------------------- |
| `npm run dev`       | Runs the site (5173) and the room server (3001) |
| `npm test`          | Runs all tests                                  |
| `npm run typecheck` | Checks types                                    |
| `npm run build`     | Builds both for production                      |

## Layout

- `frontend/` React and TypeScript, built with Vite
  - `src/app/` the way into a room and out of it
  - `src/features/` one folder for each part, with its components, logic, styles and tests
    - `home/` the first page
    - `enter/` invite links, names and avatars
    - `room/` the room and its live connection, with the `create/` page
    - `space/` walking around, and choosing a game by standing on it
    - `connection/` live video and photos between people
    - `camera/` the camera and its permission
    - `games/` one folder for each game, and `screens.ts`, which lists them
      - `photobooth/` with `lobby/`, `scene/`, `shoot/` and `strip/`
  - `src/shared/` buttons, styles and helpers used by several features
- `backend/` Node.js room server
  - `src/rooms/` who is in each room, where they stand, and the countdown to a game
  - `src/games/` each game's rules, and `list.ts`, which lists them
  - `src/http/` the connections

Rooms live in memory, so a restart closes them. If a connection drops, that person's place is held for one minute. Nothing is kept after a room closes.

### Adding a game

1. On the server, write a class that implements `Game` from `src/games/game.ts`. It gets a `Table`, which is all it can see of the room.
2. Give the game its `open` function in `src/games/list.ts`. Its spot in the space then works.
3. On the website, write a component that takes `GameProps`, and add it to `src/features/games/screens.ts` under the same id. If the game makes something worth keeping, call `onUnsaved(true)`, so that it stays open when the other person leaves. The component asks for the game's state with `shared.refresh()` when it opens and after every new connection.

Live video and photos go directly between the people in the room and are never uploaded. The background cut-out also runs on your device, using [MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/image_segmenter) and its selfie segmentation model (Apache 2.0).

## Room codes

Each code is ten letters and digits, made with HMAC-SHA-256 from a random id and a secret that only the running server knows. That gives 2⁵⁰ possibilities. Anyone with the link can join while there is space, and the person who made the room can remove the other.

## Putting it online

The `Dockerfile` checks, tests and builds everything, then makes one server that runs both the site and the rooms. A failed test stops the build.

On Google Cloud Run, connect this repository with the build type **Dockerfile**, and set:

- Public access, request-based billing, port 8080
- Instances from 0 to **1**. Rooms live in memory, so a second copy wouldn't know about them
- Request timeout 3600 seconds and concurrency 1000, because each person in a room keeps a connection open

Every push to the connected branch then goes live, which closes any open rooms. GitHub Actions runs the same checks on every branch, so check there before merging.

Anywhere else, HTTPS is required, because browsers only allow the camera on secure pages. Some networks block direct video, so some people can't connect without a TURN server.

| Setting            | For                                                                                               | Default                     |
| ------------------ | ------------------------------------------------------------------------------------------------- | --------------------------- |
| `API_PORT`, `HOST` | Where the room server listens                                                                     | `3001`, `127.0.0.1`         |
| `TRUST_PROXY=1`    | Set when the room server is behind a load balancer, so limits count visitors and not the balancer | off                         |
| `VITE_ICE_SERVERS` | STUN and TURN servers as JSON, set when building the frontend                                     | Google's public STUN server |
| `SITE_DIR`         | The built frontend, for one server to run everything                                              | off                         |
