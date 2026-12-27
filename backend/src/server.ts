import { createServer, type Server, type ServerResponse } from 'node:http';

function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

/** The room server. Stage 1 only needs a health check; rooms arrive in stage 2. */
export function createApp(): Server {
  return createServer((req, res) => {
    const path = (req.url ?? '/').split('?')[0];
    if (path === '/api/health') {
      if (req.method !== 'GET') {
        res.setHeader('allow', 'GET');
        return sendJson(res, 405, { error: 'Method not allowed' });
      }
      return sendJson(res, 200, { status: 'ok' });
    }
    return sendJson(res, 404, { error: 'Not found' });
  });
}
