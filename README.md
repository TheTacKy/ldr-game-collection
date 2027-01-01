# LDR Game Collection

A website where two people in a long-distance relationship can spend an evening together on video.

Make a room and send its link, such as `/room/7k2m9xq4hd`. You each type a name, pick or make an avatar, and arrive in a shared space where you can walk around. When you both stand on the same game, it starts after three seconds. The camera and microphone stay off until you turn them on. An account is optional, and keeps your name and avatars for any laptop.

An avatar is drawn from parts you pick, or wears a cut-out of your own face, with up to three accessories you can move, resize and tilt. You can keep eight avatars and eight faces, and change your look inside the room between games.

| Section     | Games                                 |
| ----------- | ------------------------------------- |
| Warm-up     | Question cards, Four in a row         |
| Competitive | Memory match, How well do you know me |
| Bonding     | Charades, Draw and guess, Photobooth  |

Most games have packs of prompts to pick from together, such as Food, Anime, Festivals or Growing up. The more personal ones only join in once you have both ticked them. Prompts you haven't had yet come up more often, and an account remembers which those are.

In the photobooth you appear next to each other in one live picture, in one of your real rooms, on a plain colour, or side by side. One countdown of 3, 5 or 10 seconds fires both cameras at the same moment. If you both agree, you can take a single photo again. On the strip you choose a filter and a frame colour, and can both draw on it at once. Then you download it. In the lobby you can also choose a short clip of the moments before each photo, in most browsers. It's off until one of you turns it on and you both press **Ready** with it showing. It has no sound, a sign shows while it's filmed, and it stays on your own device.

In the space and in every game you can send each other reactions, such as hearts or confetti. Games play short sounds, and the **Sounds** button turns them down or off. In Question cards you can save a card to keep it in your browser, and at the end leave each other a note, which opens once you are both back in the space.

## Run it

Needs Node 22.12 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:5174.

| Command             | What it does                                    |
| ------------------- | ----------------------------------------------- |
| `npm run dev`       | Runs the site (5174) and the room server (3001) |
| `npm test`          | Runs all tests                                  |
| `npm run typecheck` | Checks types                                    |
| `npm run build`     | Builds both for production                      |

## Layout

- `frontend/` React and TypeScript, built with Vite
  - `src/app/` the way into a room and out of it
  - `src/features/` one folder for each part, with its components, logic, styles and tests
    - `home/` the first page
    - `enter/` invite links, and the page with your name and avatar
    - `closet/` saved avatars and faces, in the browser and in accounts
    - `dress/` picking an avatar, and the menu for making one
    - `account/` signing up, in and out
    - `avatar/` the drawn people who walk, and making one with your own face
    - `room/` the room and its live connection
    - `space/` walking around, and choosing a game by standing on it
    - `connection/` live video, sound and photos between people
    - `camera/` the camera, the microphone and their buttons
    - `games/` one folder for each game, and `screens.ts`, which lists them
      - `packs/` picking packs, which most games start with
      - `frame/` what every game but the photobooth has around it
      - `turns/` what charades and drawing share
      - `photobooth/` with `lobby/`, `scene/`, `shoot/` and `strip/`
  - `src/shared/` buttons, styles and helpers used by several features
- `backend/` Node.js room server
  - `src/rooms/` who is in each room, how they look, where they stand, and the countdown to a game
  - `src/games/` each game's rules and packs of prompts, and `list.ts`, which lists them
  - `src/accounts/` usernames, hashed passwords, saved avatars and faces, and the tables they are kept in
  - `src/http/` the connections

Rooms live in memory, so a restart closes them. If a connection drops, that person's place is held for one minute. Nothing about a room is kept after it closes.

### Adding a game

1. On the server, write a class that implements `Game` from `src/games/game.ts`. It gets a `Table`, which is all it can see of the room. Leave anything one person mustn't know out of `stateFor`. `src/games/fakeTable.ts` stands in for a room in tests.
2. Give the game its `open` function in `src/games/list.ts`. Its spot in the space then works.
3. On the website, write a component that takes `GameProps`, and add it to `src/features/games/screens.ts` under the same id. If the game makes something worth keeping, call `onUnsaved` with a sentence about what would be lost, so that it stays open when the other person leaves, and `useLeaveWarning`, so that the browser asks before a reload. Its sounds go in `games/gameSounds.ts`. `useGame` in `games/frame/` gives the component the game's state, and `GameFrame` goes around it.
4. Add the messages its buttons send to `TYPES` in `backend/src/rooms/chaos.ts`. That test presses everything in every game, and fails for one that isn't listed.

### Adding a part or an accessory to the avatars

Add it to `OPTIONS` in `frontend/src/features/avatar/look.ts`, draw it in `people.tsx`, and add its id to `backend/src/rooms/look.ts`, which refuses anything it doesn't know. A test fails while the two lists differ.

### Where avatars and faces are kept

- A guest's stay in their browser (IndexedDB). If the browser refuses to store them, they last until the page closes.
- With an account, avatars are kept on the server. A face stays in the browser, under that account, until its owner presses **Save to my account**.
- Rooms only pass on how somebody looks. The picture of a face goes directly from one browser to the other.
- Deleting a face, or an account, removes its rows and overwrites them in the file. Copies you made of the file yourself still have them.

Live video and photos go directly between the people in the room and are never uploaded. Charades only records replays once both people have said yes, without sound, and each browser holds its clips in memory until either person stops replays, plays again or goes back, which deletes them for both. Reloading or leaving the page loses your own. The photobooth films its clip in the same way, and only when both were ready with it turned on. The background cut-out also runs on your device, using [MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/image_segmenter) and its selfie segmentation model (Apache 2.0).

## Room codes

Each code is ten letters and digits, made with HMAC-SHA-256 from a random id and a secret that only the running server knows. That gives 2⁵⁰ possibilities. Anyone with the link can join while there is space, and the person who made the room can remove the other.

## Putting it online

The `Dockerfile` checks, tests and builds everything, then makes one server that runs both the site and the rooms. A failed test stops the build.

On Google Cloud Run, connect this repository with the build type **Dockerfile**, and set:

- Public access, request-based billing, port 8080
- Instances from 0 to **1**. Rooms live in memory, so a second copy wouldn't know about them
- Request timeout 3600 seconds and concurrency 1000, because each person in a room keeps a connection open

Every push to the connected branch then goes live, which closes any open rooms. GitHub Actions runs the same checks on every branch, so check there before merging.

Anywhere else, HTTPS is required, because browsers only allow the camera on secure pages. Some networks block direct video, so some people can't connect without a relay (TURN server). Set one up with a provider, then fill in the settings below.

Accounts, with their avatars and any faces people chose to save, are kept in one SQLite file. A file from an older version is brought up to date when the server starts, so copy it first if you may want to go back. Cloud Run forgets its files at every restart, so without `ACCOUNTS_DB` on a disk that lasts, the online site offers no accounts and everybody is a guest.

| Setting                          | For                                                                                               | Default                                        |
| -------------------------------- | ------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `API_PORT`, `HOST`               | Where the room server listens                                                                     | `3001`, `127.0.0.1`                            |
| `TRUST_PROXY=1`                  | Set when the room server is behind a load balancer, so limits count visitors and not the balancer | off                                            |
| `TURN_URLS`                      | Addresses of the relay, separated by commas                                                       | none                                           |
| `TURN_SECRET`                    | The relay's shared secret, for passwords that run out after 12 hours                              | none                                           |
| `TURN_USERNAME`, `TURN_PASSWORD` | For a relay with a fixed login instead                                                            | none                                           |
| `ACCOUNTS_DB`                    | The file that accounts are kept in                                                                | `data/accounts.db` in development, none online |
| `SITE_DIR`                       | The built frontend, for one server to run everything                                              | off                                            |

## Pictures and words

The avatars and icons were drawn for this site. The typeface is [Schibsted Grotesk](https://github.com/schibsted/schibsted-grotesk) (SIL Open Font License 1.1). All questions and prompts were written for this site.
