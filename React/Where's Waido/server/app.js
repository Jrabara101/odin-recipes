import { DatabaseConfigurationError, getSharedRepository } from './db/index.js';
import { createGameService, HttpError } from './gameService.js';

const MAX_BODY_BYTES = 16 * 1024;

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req) {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
      return req.body;
    }
    const raw = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : String(req.body);
    if (!raw.trim()) return {};
    try {
      return JSON.parse(raw);
    } catch {
      throw new HttpError(400, 'Invalid JSON request body.', 'INVALID_JSON');
    }
  }

  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;

    req.on('data', (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        reject(new HttpError(413, 'Request body too large.', 'BODY_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new HttpError(400, 'Invalid JSON request body.', 'INVALID_JSON'));
      }
    });

    req.on('error', (err) => reject(err));
  });
}

export function createApiHandler({ getService } = {}) {
  const resolveService =
    getService ||
    (async () => {
      const repo = await getSharedRepository();
      return createGameService({ repo });
    });

  return async function handleApiRequest(req, res) {
    try {
      const method = (req.method || 'GET').toUpperCase();
      const parsedUrl = new URL(req.url || '/', 'http://localhost');
      const pathname = parsedUrl.pathname.replace(/\/+$/, '') || '/';

      if (method === 'OPTIONS') {
        res.statusCode = 204;
        res.end();
        return;
      }

      const service = await resolveService();

      if (method === 'GET' && pathname === '/api/health') {
        sendJson(res, 200, await service.health());
        return;
      }

      if (method === 'GET' && pathname === '/api/scenes') {
        sendJson(res, 200, await service.listScenes());
        return;
      }

      const leaderboardMatch = pathname.match(/^\/api\/scenes\/([^/]+)\/leaderboard$/);
      if (method === 'GET' && leaderboardMatch) {
        const slug = decodeURIComponent(leaderboardMatch[1]);
        sendJson(res, 200, await service.getLeaderboard(slug));
        return;
      }

      if (method === 'POST' && pathname === '/api/games') {
        const body = await readJsonBody(req);
        const result = await service.startGame(body.sceneSlug);
        sendJson(res, 201, result);
        return;
      }

      const guessMatch = pathname.match(/^\/api\/games\/([^/]+)\/guess$/);
      if (method === 'POST' && guessMatch) {
        const sessionId = decodeURIComponent(guessMatch[1]);
        const body = await readJsonBody(req);
        const result = await service.submitGuess(sessionId, body);
        sendJson(res, 200, result);
        return;
      }

      const scoreMatch = pathname.match(/^\/api\/games\/([^/]+)\/score$/);
      if (method === 'POST' && scoreMatch) {
        const sessionId = decodeURIComponent(scoreMatch[1]);
        const body = await readJsonBody(req);
        const result = await service.submitScore(sessionId, body);
        sendJson(res, 201, result);
        return;
      }

      sendJson(res, 404, { error: 'API route not found.', code: 'NOT_FOUND' });
    } catch (err) {
      if (err instanceof HttpError || err instanceof DatabaseConfigurationError) {
        sendJson(res, err.statusCode, {
          error: err.message,
          code: err.code || 'SERVICE_UNAVAILABLE',
        });
        return;
      }
      console.error('[api] unhandled error:', err);
      sendJson(res, 500, {
        error: 'An unexpected server error occurred.',
        code: 'INTERNAL_SERVER_ERROR',
      });
    }
  };
}
