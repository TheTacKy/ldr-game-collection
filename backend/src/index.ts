import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { Accounts } from './accounts/accounts.js';
import { createApp } from './http/server.js';

// Not PORT: dev tools often set that for the frontend.
const port = Number(process.env.API_PORT ?? 3001);
const host = process.env.HOST ?? '127.0.0.1';
// A deployed server often loses its disk when it restarts, so there accounts need a place chosen on purpose.
const accountsFile = process.env.ACCOUNTS_DB ?? (process.env.NODE_ENV === 'production' ? '' : 'data/accounts.db');
if (accountsFile) mkdirSync(dirname(accountsFile), { recursive: true });
const accounts = accountsFile ? new Accounts(accountsFile) : null;
const app = createApp({ accounts, behindProxy: process.env.TRUST_PROXY === '1', siteDir: process.env.SITE_DIR });

app.server.listen(port, host, () => console.log(`Room server listening on http://${host}:${port}`));

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => app.close(() => process.exit(0)));
}
