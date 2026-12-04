import crypto from 'node:crypto';

export const HIT_MARGIN = 0.015;
export const MAX_LEADERBOARD_SIZE = 10;
export const MAX_PLAYER_NAME_LENGTH = 24;

export class HttpError extends Error {
  constructor(statusCode, message, code = 'BAD_REQUEST') {
    super(message);
    this.name = 'HttpError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function isHitWithinTarget(x, y, target, margin = HIT_MARGIN) {
  return (
    x >= target.minX - margin &&
    x <= target.maxX + margin &&
    y >= target.minY - margin &&
    y <= target.maxY + margin
  );
}

export function sanitizePlayerName(raw) {
  if (typeof raw !== 'string') {
    throw new HttpError(400, 'Please enter a valid display name.', 'INVALID_NAME');
  }
  const withoutControls = Array.from(raw)
    .filter((ch) => {
      const code = ch.codePointAt(0);
      return code >= 32 && code !== 127;
    })
    .join('');
  const cleaned = withoutControls.replace(/\s+/g, ' ').trim();
  if (cleaned.length < 1) {
    throw new HttpError(400, 'Please enter a display name.', 'INVALID_NAME');
  }
  if (cleaned.length > MAX_PLAYER_NAME_LENGTH) {
    throw new HttpError(
      400,
      `Display name must be ${MAX_PLAYER_NAME_LENGTH} characters or fewer.`,
      'INVALID_NAME',
    );
  }
  return cleaned;
}

export function evaluateLeaderboardPlacement(durationMs, topScores, maxSize = MAX_LEADERBOARD_SIZE) {
  const fasterCount = topScores.filter((entry) => entry.durationMs <= durationMs).length;
  const projectedRank = fasterCount + 1;
  const qualifies =
    topScores.length < maxSize || durationMs < topScores[maxSize - 1].durationMs;
  const cutoffDurationMs =
    topScores.length >= maxSize ? topScores[maxSize - 1].durationMs : null;

  return {
    qualifiesForLeaderboard: qualifies,
    projectedRank: qualifies ? projectedRank : null,
    cutoffDurationMs,
  };
}

export function createGameService({
  repo,
  clock = () => Date.now(),
  idGenerator = () => crypto.randomUUID(),
} = {}) {
  return {
    async health() {
      return {
        status: 'ok',
        db: repo.dialect,
      };
    },

    async listScenes() {
      const scenes = await repo.listScenes();
      return { scenes };
    },

    async getLeaderboard(sceneSlug) {
      const scene = await repo.getPublicSceneBySlug(sceneSlug);
      if (!scene) {
        throw new HttpError(404, 'Scene not found.', 'SCENE_NOT_FOUND');
      }
      const scores = await repo.getTopScores(scene.id, MAX_LEADERBOARD_SIZE);
      return {
        scene: {
          id: scene.id,
          slug: scene.slug,
          title: scene.title,
          difficulty: scene.difficulty,
        },
        scores,
      };
    },

    async startGame(sceneSlug) {
      if (typeof sceneSlug !== 'string' || !sceneSlug.trim()) {
        throw new HttpError(400, 'A valid sceneSlug is required.', 'INVALID_SCENE');
      }
      const scene = await repo.getPublicSceneBySlug(sceneSlug.trim());
      if (!scene) {
        throw new HttpError(404, 'Scene not found.', 'SCENE_NOT_FOUND');
      }

      const sessionId = idGenerator();
      const startedAt = clock();
      await repo.createGameSession({
        id: sessionId,
        sceneId: scene.id,
        startedAt,
      });

      return {
        sessionId,
        scene,
        startedAt,
        foundCharacters: [],
      };
    },

    async submitGuess(sessionId, { characterId, x, y } = {}) {
      const session = await repo.getGameSession(sessionId);
      if (!session) {
        throw new HttpError(404, 'Game session not found.', 'SESSION_NOT_FOUND');
      }
      if (session.finishedAt !== null) {
        throw new HttpError(409, 'This round is already complete.', 'SESSION_COMPLETED');
      }

      const parsedCharId = Number(characterId);
      if (!Number.isInteger(parsedCharId) || parsedCharId <= 0) {
        throw new HttpError(400, 'A valid characterId is required.', 'INVALID_CHARACTER');
      }
      if (
        typeof x !== 'number' ||
        typeof y !== 'number' ||
        !Number.isFinite(x) ||
        !Number.isFinite(y) ||
        x < 0 ||
        x > 1 ||
        y < 0 ||
        y > 1
      ) {
        throw new HttpError(
          400,
          'Normalized coordinates x and y must be numbers between 0 and 1.',
          'INVALID_COORDINATES',
        );
      }

      const target = await repo.getTargetCharacter(session.sceneId, parsedCharId);
      if (!target) {
        throw new HttpError(400, 'Character does not belong to this scene.', 'INVALID_CHARACTER');
      }

      if (session.foundCharacterIds.includes(target.id)) {
        throw new HttpError(409, `${target.name} has already been found.`, 'ALREADY_FOUND');
      }

      if (!isHitWithinTarget(x, y, target)) {
        return {
          correct: false,
          message: `Not quite — keep scanning for ${target.name}!`,
        };
      }

      const now = clock();
      const updatedFoundIds = await repo.recordFind({
        sessionId: session.id,
        characterId: target.id,
        foundAt: now,
      });
      const totalCount = await repo.countSceneCharacters(session.sceneId);
      const completed = updatedFoundIds.length >= totalCount;

      let durationMs = null;
      let qualifiesForLeaderboard = false;
      let projectedRank = null;
      let cutoffDurationMs = null;

      if (completed) {
        const elapsed = Math.max(1, now - session.startedAt);
        const completion = await repo.completeGameSession({
          sessionId: session.id,
          finishedAt: now,
          durationMs: elapsed,
        });
        durationMs = completion.durationMs;

        const topScores = await repo.getTopScores(session.sceneId, MAX_LEADERBOARD_SIZE);
        const placement = evaluateLeaderboardPlacement(durationMs, topScores, MAX_LEADERBOARD_SIZE);
        qualifiesForLeaderboard = placement.qualifiesForLeaderboard;
        projectedRank = placement.projectedRank;
        cutoffDurationMs = placement.cutoffDurationMs;
      }

      return {
        correct: true,
        message: completed
          ? `Found ${target.name} — scene complete!`
          : `Nice eye! You spotted ${target.name}.`,
        foundCharacter: {
          id: target.id,
          slug: target.slug,
          name: target.name,
          x: target.xNorm,
          y: target.yNorm,
        },
        foundCount: updatedFoundIds.length,
        totalCount,
        completed,
        durationMs,
        qualifiesForLeaderboard,
        projectedRank,
        cutoffDurationMs,
      };
    },

    async submitScore(sessionId, { playerName } = {}) {
      const cleanedName = sanitizePlayerName(playerName);
      const result = await repo.submitScore({
        sessionId,
        playerName: cleanedName,
        createdAt: clock(),
        maxLeaderboardSize: MAX_LEADERBOARD_SIZE,
      });

      if (result.error === 'NOT_FOUND') {
        throw new HttpError(404, 'Game session not found.', 'SESSION_NOT_FOUND');
      }
      if (result.error === 'NOT_COMPLETED') {
        throw new HttpError(
          409,
          'Finish finding all characters before submitting a score.',
          'SESSION_INCOMPLETE',
        );
      }
      if (result.error === 'ALREADY_SUBMITTED') {
        throw new HttpError(
          409,
          'A score has already been recorded for this round.',
          'ALREADY_SUBMITTED',
        );
      }
      if (result.error === 'NOT_QUALIFIED') {
        throw new HttpError(
          409,
          'This time did not place in the Top 10 leaderboard.',
          'NOT_QUALIFIED',
        );
      }

      return {
        score: result.score,
        leaderboard: result.leaderboard,
      };
    },
  };
}
