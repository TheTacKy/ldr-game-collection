import { createApp } from './http/server.js';

// Not PORT: dev tools often set that for the frontend.
const port = Number(process.env.API_PORT ?? 3001);
const host = process.env.HOST ?? '127.0.0.1';
const app = createApp({ behindProxy: process.env.TRUST_PROXY === '1', siteDir: process.env.SITE_DIR });

app.server.listen(port, host, () => console.log(`Room server listening on http://${host}:${port}`));

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => app.close(() => process.exit(0)));
}
