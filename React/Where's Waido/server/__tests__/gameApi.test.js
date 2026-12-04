// @vitest-environment node
import { EventEmitter } from 'node:events';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApiHandler } from '../app.js';
import { SCENES_DATA } from '../data/scenes.js';
import { createRepository, DatabaseConfigurationError } from '../db/index.js';
import { createGameService } from '../gameService.js';

function createMockReq(method, url, body) {
  const req = new EventEmitter();
  req.method = method;
  req.url = url;
  req.headers = { 'content-type': 'application/json' };
  if (body !== undefined) {
    req.body = body;
  }
  return req;
}

function createMockRes() {
  const headers = {};
  let rawBody = '';
  return {
    statusCode: 200,
    headers,
    setHeader(key, value) {
      headers[key.toLowerCase()] = value;
    },
    end(chunk = '') {
      rawBody += chunk;
    },
    json() {
      return rawBody ? JSON.parse(rawBody) : null;
    },
  };
}

async function invoke(handler, method, url, body) {
  const req = createMockReq(method, url, body);
  const res = createMockRes();
  await handler(req, res);
  return { status: res.statusCode, data: res.json(), headers: res.headers };
}

describe('Where’s Waldo Backend API & Anti-Cheat Guarantees', () => {
  let repo;
  let now;
  let handler;

  beforeEach(async () => {
    now = 1_700_000_000_000;
    repo = await createRepository({ databaseUrl: '', sqlitePath: ':memory:', isVercel: false });
    const service = createGameService({ repo, clock: () => now });
    handler = createApiHandler({ getService: async () => service });
  });

  afterEach(async () => {
    await repo.close();
  });

  it('lists all 3 scenes with 11 total characters and NEVER leaks coordinates', async () => {
    const res = await invoke(handler, 'GET', '/api/scenes');
    expect(res.status).toBe(200);
    expect(res.data.scenes).toHaveLength(3);

    const totalChars = res.data.scenes.reduce((sum, s) => sum + s.characters.length, 0);
    expect(totalChars).toBe(11);

    const serialized = JSON.stringify(res.data);
    for (const forbidden of ['xNorm', 'yNorm', 'minX', 'maxX', 'minY', 'maxY', 'x_norm', 'min_x']) {
      expect(serialized).not.toContain(forbidden);
    }
  });

  it('validates hits, misses, grace margin, server-side timing, and prevents score tampering', async () => {
    const start = await invoke(handler, 'POST', '/api/games', { sceneSlug: 'sunlit-boardwalk' });
    expect(start.status).toBe(201);
    const { sessionId, scene } = start.data;
    expect(sessionId).toBeTruthy();
    expect(scene.characters).toHaveLength(3);

    const targetMeta = SCENES_DATA[0].characters;
    const [coral, barnaby, lime] = scene.characters;

    // 1. Out-of-bounds coordinates rejected
    const badCoord = await invoke(handler, 'POST', `/api/games/${sessionId}/guess`, {
      characterId: coral.id,
      x: 1.5,
      y: 0.5,
    });
    expect(badCoord.status).toBe(400);

    // 2. Miss returns correct: false without leaking coordinates
    now += 3_000;
    const miss = await invoke(handler, 'POST', `/api/games/${sessionId}/guess`, {
      characterId: coral.id,
      x: 0.05,
      y: 0.05,
    });
    expect(miss.status).toBe(200);
    expect(miss.data.correct).toBe(false);
    expect(miss.data.foundCharacter).toBeUndefined();

    // 3. Cannot submit score before finishing
    const earlyScore = await invoke(handler, 'POST', `/api/games/${sessionId}/score`, {
      playerName: 'Impatient',
    });
    expect(earlyScore.status).toBe(409);

    // 4. Hit within grace margin (+0.01 beyond maxX) succeeds
    now += 4_000;
    const hit1 = await invoke(handler, 'POST', `/api/games/${sessionId}/guess`, {
      characterId: coral.id,
      x: targetMeta[0].maxX + 0.01,
      y: targetMeta[0].yNorm,
    });
    expect(hit1.status).toBe(200);
    expect(hit1.data.correct).toBe(true);
    expect(hit1.data.completed).toBe(false);
    expect(hit1.data.foundCharacter.x).toBe(targetMeta[0].xNorm);
    expect(hit1.data.foundCharacter.y).toBe(targetMeta[0].yNorm);

    // 5. Duplicate find is rejected
    const dupHit = await invoke(handler, 'POST', `/api/games/${sessionId}/guess`, {
      characterId: coral.id,
      x: targetMeta[0].xNorm,
      y: targetMeta[0].yNorm,
    });
    expect(dupHit.status).toBe(409);

    // 6. Find remaining two characters; total elapsed server time = 3000 + 4000 + 5000 + 2500 = 14500ms
    now += 5_000;
    const hit2 = await invoke(handler, 'POST', `/api/games/${sessionId}/guess`, {
      characterId: barnaby.id,
      x: targetMeta[1].xNorm,
      y: targetMeta[1].yNorm,
    });
    expect(hit2.data.correct).toBe(true);
    expect(hit2.data.completed).toBe(false);

    now += 2_500;
    const hit3 = await invoke(handler, 'POST', `/api/games/${sessionId}/guess`, {
      characterId: lime.id,
      x: targetMeta[2].xNorm,
      y: targetMeta[2].yNorm,
    });
    expect(hit3.status).toBe(200);
    expect(hit3.data.correct).toBe(true);
    expect(hit3.data.completed).toBe(true);
    expect(hit3.data.durationMs).toBe(14_500);
    expect(hit3.data.qualifiesForLeaderboard).toBe(true);
    expect(hit3.data.projectedRank).toBe(1);

    // 7. Guessing after completion is rejected
    const afterDone = await invoke(handler, 'POST', `/api/games/${sessionId}/guess`, {
      characterId: lime.id,
      x: targetMeta[2].xNorm,
      y: targetMeta[2].yNorm,
    });
    expect(afterDone.status).toBe(409);

    // 8. Client-spoofed durationMs is completely ignored; server uses 14500ms
    const saveScore = await invoke(handler, 'POST', `/api/games/${sessionId}/score`, {
      playerName: '  Ada   Lovelace  ',
      durationMs: 50,
    });
    expect(saveScore.status).toBe(201);
    expect(saveScore.data.score.playerName).toBe('Ada Lovelace');
    expect(saveScore.data.score.durationMs).toBe(14_500);
    expect(saveScore.data.score.rank).toBe(1);

    // 9. Second submission for the same session is blocked
    const dupScore = await invoke(handler, 'POST', `/api/games/${sessionId}/score`, {
      playerName: 'Replay Bot',
    });
    expect(dupScore.status).toBe(409);
  });

  it('enforces Top 10 leaderboard qualification and ranking order', async () => {
    const targetMeta = SCENES_DATA[0].characters;

    async function completeRun(elapsedMs) {
      const start = await invoke(handler, 'POST', '/api/games', { sceneSlug: 'sunlit-boardwalk' });
      const { sessionId, scene } = start.data;
      let lastRes;
      for (let i = 0; i < scene.characters.length; i++) {
        if (i === scene.characters.length - 1) {
          now += elapsedMs;
        }
        lastRes = await invoke(handler, 'POST', `/api/games/${sessionId}/guess`, {
          characterId: scene.characters[i].id,
          x: targetMeta[i].xNorm,
          y: targetMeta[i].yNorm,
        });
      }
      return { sessionId, finalGuess: lastRes.data };
    }

    // Seed 10 runs with times 10s, 20s, ..., 100s
    for (let i = 1; i <= 10; i++) {
      const { sessionId, finalGuess } = await completeRun(i * 10_000);
      expect(finalGuess.qualifiesForLeaderboard).toBe(true);
      const saved = await invoke(handler, 'POST', `/api/games/${sessionId}/score`, {
        playerName: `Player ${i}`,
      });
      expect(saved.status).toBe(201);
    }

    // 11th run at 120s does NOT qualify
    const slowRun = await completeRun(120_000);
    expect(slowRun.finalGuess.qualifiesForLeaderboard).toBe(false);
    expect(slowRun.finalGuess.cutoffDurationMs).toBe(100_000);
    const rejectedSlow = await invoke(handler, 'POST', `/api/games/${slowRun.sessionId}/score`, {
      playerName: 'Too Slow',
    });
    expect(rejectedSlow.status).toBe(409);

    // 12th run at 15s DOES qualify at rank #2 and knocks 100s off the Top 10
    const fastRun = await completeRun(15_000);
    expect(fastRun.finalGuess.qualifiesForLeaderboard).toBe(true);
    expect(fastRun.finalGuess.projectedRank).toBe(2);

    const savedFast = await invoke(handler, 'POST', `/api/games/${fastRun.sessionId}/score`, {
      playerName: 'Speedrunner',
    });
    expect(savedFast.status).toBe(201);
    expect(savedFast.data.score.rank).toBe(2);
    expect(savedFast.data.leaderboard).toHaveLength(10);
    expect(savedFast.data.leaderboard[1].playerName).toBe('Speedrunner');
    expect(savedFast.data.leaderboard[9].durationMs).toBe(90_000);
  });

  it('fails explicitly with 503 on Vercel when DATABASE_URL is not configured', async () => {
    await expect(
      createRepository({ databaseUrl: '', isVercel: true }),
    ).rejects.toBeInstanceOf(DatabaseConfigurationError);

    const unconfiguredHandler = createApiHandler({
      getService: async () => {
        throw new DatabaseConfigurationError('Missing Neon DATABASE_URL');
      },
    });
    const res = await invoke(unconfiguredHandler, 'GET', '/api/health');
    expect(res.status).toBe(503);
    expect(res.data.error).toContain('DATABASE_URL');
  });
});
