import { Pool } from 'pg';

export function createPostgresAdapter({ connectionString }) {
  const pool = new Pool({
    connectionString,
    max: 5,
    idleTimeoutMillis: 15_000,
    connectionTimeoutMillis: 10_000,
  });

  function mapPublicCharacter(row) {
    return {
      id: Number(row.id),
      slug: row.slug,
      name: row.name,
      description: row.description,
      avatarUrl: row.avatar_url,
    };
  }

  function mapTargetCharacter(row) {
    return {
      id: Number(row.id),
      sceneId: Number(row.scene_id),
      slug: row.slug,
      name: row.name,
      description: row.description,
      avatarUrl: row.avatar_url,
      xNorm: Number(row.x_norm),
      yNorm: Number(row.y_norm),
      minX: Number(row.min_x),
      maxX: Number(row.max_x),
      minY: Number(row.min_y),
      maxY: Number(row.max_y),
    };
  }

  function mapScene(row, characters, bestTimeMs = null) {
    return {
      id: Number(row.id),
      slug: row.slug,
      title: row.title,
      subtitle: row.subtitle,
      difficulty: row.difficulty,
      imageUrl: row.image_url,
      width: Number(row.width),
      height: Number(row.height),
      targetCount: characters.length,
      bestTimeMs: bestTimeMs === null || bestTimeMs === undefined ? null : Number(bestTimeMs),
      characters,
    };
  }

  return {
    dialect: 'postgres',

    async init(scenesData) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(`
          CREATE TABLE IF NOT EXISTS scenes (
            id SERIAL PRIMARY KEY,
            slug TEXT NOT NULL UNIQUE,
            title TEXT NOT NULL,
            subtitle TEXT NOT NULL,
            difficulty TEXT NOT NULL,
            image_url TEXT NOT NULL,
            width INTEGER NOT NULL,
            height INTEGER NOT NULL,
            sort_order INTEGER NOT NULL DEFAULT 0
          );

          CREATE TABLE IF NOT EXISTS characters (
            id SERIAL PRIMARY KEY,
            scene_id INTEGER NOT NULL REFERENCES scenes(id) ON DELETE CASCADE,
            slug TEXT NOT NULL,
            name TEXT NOT NULL,
            description TEXT NOT NULL,
            avatar_url TEXT NOT NULL,
            x_norm DOUBLE PRECISION NOT NULL,
            y_norm DOUBLE PRECISION NOT NULL,
            min_x DOUBLE PRECISION NOT NULL,
            max_x DOUBLE PRECISION NOT NULL,
            min_y DOUBLE PRECISION NOT NULL,
            max_y DOUBLE PRECISION NOT NULL,
            UNIQUE(scene_id, slug)
          );

          CREATE TABLE IF NOT EXISTS game_sessions (
            id TEXT PRIMARY KEY,
            scene_id INTEGER NOT NULL REFERENCES scenes(id) ON DELETE CASCADE,
            started_at BIGINT NOT NULL,
            finished_at BIGINT,
            duration_ms INTEGER,
            score_submitted BOOLEAN NOT NULL DEFAULT FALSE
          );

          CREATE TABLE IF NOT EXISTS session_finds (
            session_id TEXT NOT NULL REFERENCES game_sessions(id) ON DELETE CASCADE,
            character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
            found_at BIGINT NOT NULL,
            PRIMARY KEY (session_id, character_id)
          );

          CREATE TABLE IF NOT EXISTS scores (
            id SERIAL PRIMARY KEY,
            scene_id INTEGER NOT NULL REFERENCES scenes(id) ON DELETE CASCADE,
            session_id TEXT NOT NULL UNIQUE REFERENCES game_sessions(id) ON DELETE CASCADE,
            player_name TEXT NOT NULL,
            duration_ms INTEGER NOT NULL,
            created_at BIGINT NOT NULL
          );

          CREATE INDEX IF NOT EXISTS idx_scores_scene_rank
            ON scores(scene_id, duration_ms ASC, created_at ASC);
        `);

        for (const scene of scenesData) {
          const sceneRes = await client.query(
            `
            INSERT INTO scenes (slug, title, subtitle, difficulty, image_url, width, height, sort_order)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            ON CONFLICT (slug) DO UPDATE SET
              title = EXCLUDED.title,
              subtitle = EXCLUDED.subtitle,
              difficulty = EXCLUDED.difficulty,
              image_url = EXCLUDED.image_url,
              width = EXCLUDED.width,
              height = EXCLUDED.height,
              sort_order = EXCLUDED.sort_order
            RETURNING id
          `,
            [
              scene.slug,
              scene.title,
              scene.subtitle,
              scene.difficulty,
              scene.imageUrl,
              scene.width,
              scene.height,
              scene.sortOrder,
            ],
          );
          const sceneId = Number(sceneRes.rows[0].id);

          for (const ch of scene.characters) {
            await client.query(
              `
              INSERT INTO characters (
                scene_id, slug, name, description, avatar_url,
                x_norm, y_norm, min_x, max_x, min_y, max_y
              )
              VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
              ON CONFLICT (scene_id, slug) DO UPDATE SET
                name = EXCLUDED.name,
                description = EXCLUDED.description,
                avatar_url = EXCLUDED.avatar_url,
                x_norm = EXCLUDED.x_norm,
                y_norm = EXCLUDED.y_norm,
                min_x = EXCLUDED.min_x,
                max_x = EXCLUDED.max_x,
                min_y = EXCLUDED.min_y,
                max_y = EXCLUDED.max_y
            `,
              [
                sceneId,
                ch.slug,
                ch.name,
                ch.description,
                ch.avatarUrl,
                ch.xNorm,
                ch.yNorm,
                ch.minX,
                ch.maxX,
                ch.minY,
                ch.maxY,
              ],
            );
          }
        }
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },

    async listScenes() {
      const scenesRes = await pool.query(`
        SELECT s.*,
          (SELECT MIN(sc.duration_ms) FROM scores sc WHERE sc.scene_id = s.id) AS best_time_ms
        FROM scenes s
        ORDER BY s.sort_order ASC, s.id ASC
      `);
      const charsRes = await pool.query(
        'SELECT id, scene_id, slug, name, description, avatar_url FROM characters ORDER BY id ASC',
      );
      const charsByScene = new Map();
      for (const row of charsRes.rows) {
        const sid = Number(row.scene_id);
        if (!charsByScene.has(sid)) charsByScene.set(sid, []);
        charsByScene.get(sid).push(mapPublicCharacter(row));
      }

      return scenesRes.rows.map((row) =>
        mapScene(row, charsByScene.get(Number(row.id)) || [], row.best_time_ms),
      );
    },

    async getPublicSceneBySlug(slug) {
      const sceneRes = await pool.query(
        `
        SELECT s.*,
          (SELECT MIN(sc.duration_ms) FROM scores sc WHERE sc.scene_id = s.id) AS best_time_ms
        FROM scenes s
        WHERE s.slug = $1
      `,
        [slug],
      );
      if (sceneRes.rows.length === 0) return null;

      const row = sceneRes.rows[0];
      const charsRes = await pool.query(
        'SELECT id, slug, name, description, avatar_url FROM characters WHERE scene_id = $1 ORDER BY id ASC',
        [row.id],
      );
      return mapScene(row, charsRes.rows.map(mapPublicCharacter), row.best_time_ms);
    },

    async getTargetCharacter(sceneId, characterId) {
      const res = await pool.query('SELECT * FROM characters WHERE id = $1 AND scene_id = $2', [
        characterId,
        sceneId,
      ]);
      return res.rows.length > 0 ? mapTargetCharacter(res.rows[0]) : null;
    },

    async countSceneCharacters(sceneId) {
      const res = await pool.query('SELECT COUNT(*) AS count FROM characters WHERE scene_id = $1', [
        sceneId,
      ]);
      return Number(res.rows[0].count);
    },

    async createGameSession({ id, sceneId, startedAt }) {
      await pool.query(
        'INSERT INTO game_sessions (id, scene_id, started_at, score_submitted) VALUES ($1, $2, $3, FALSE)',
        [id, sceneId, startedAt],
      );
      return { id, sceneId, startedAt };
    },

    async getGameSession(sessionId) {
      const res = await pool.query(
        `
        SELECT gs.*, s.slug AS scene_slug
        FROM game_sessions gs
        JOIN scenes s ON s.id = gs.scene_id
        WHERE gs.id = $1
      `,
        [sessionId],
      );
      if (res.rows.length === 0) return null;

      const row = res.rows[0];
      const findsRes = await pool.query(
        'SELECT character_id FROM session_finds WHERE session_id = $1 ORDER BY found_at ASC',
        [sessionId],
      );

      return {
        id: row.id,
        sceneId: Number(row.scene_id),
        sceneSlug: row.scene_slug,
        startedAt: Number(row.started_at),
        finishedAt: row.finished_at === null ? null : Number(row.finished_at),
        durationMs: row.duration_ms === null ? null : Number(row.duration_ms),
        scoreSubmitted: Boolean(row.score_submitted),
        foundCharacterIds: findsRes.rows.map((r) => Number(r.character_id)),
      };
    },

    async recordFind({ sessionId, characterId, foundAt }) {
      await pool.query(
        `
        INSERT INTO session_finds (session_id, character_id, found_at)
        VALUES ($1, $2, $3)
        ON CONFLICT (session_id, character_id) DO NOTHING
      `,
        [sessionId, characterId, foundAt],
      );

      const findsRes = await pool.query(
        'SELECT character_id FROM session_finds WHERE session_id = $1 ORDER BY found_at ASC',
        [sessionId],
      );
      return findsRes.rows.map((r) => Number(r.character_id));
    },

    async completeGameSession({ sessionId, finishedAt, durationMs }) {
      await pool.query(
        `
        UPDATE game_sessions
        SET finished_at = $1, duration_ms = $2
        WHERE id = $3 AND finished_at IS NULL
      `,
        [finishedAt, durationMs, sessionId],
      );

      const res = await pool.query(
        'SELECT finished_at, duration_ms FROM game_sessions WHERE id = $1',
        [sessionId],
      );
      return {
        finishedAt: Number(res.rows[0].finished_at),
        durationMs: Number(res.rows[0].duration_ms),
      };
    },

    async getTopScores(sceneId, limit = 10) {
      const res = await pool.query(
        `
        SELECT id, player_name, duration_ms, created_at
        FROM scores
        WHERE scene_id = $1
        ORDER BY duration_ms ASC, created_at ASC, id ASC
        LIMIT $2
      `,
        [sceneId, limit],
      );

      return res.rows.map((row, index) => ({
        id: Number(row.id),
        rank: index + 1,
        playerName: row.player_name,
        durationMs: Number(row.duration_ms),
        createdAt: Number(row.created_at),
      }));
    },

    async submitScore({ sessionId, playerName, createdAt, maxLeaderboardSize = 10 }) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const sessionRes = await client.query(
          'SELECT * FROM game_sessions WHERE id = $1 FOR UPDATE',
          [sessionId],
        );

        if (sessionRes.rows.length === 0) {
          await client.query('ROLLBACK');
          return { error: 'NOT_FOUND' };
        }
        const session = sessionRes.rows[0];
        if (session.finished_at === null || session.duration_ms === null) {
          await client.query('ROLLBACK');
          return { error: 'NOT_COMPLETED' };
        }
        if (session.score_submitted) {
          await client.query('ROLLBACK');
          return { error: 'ALREADY_SUBMITTED' };
        }

        const sceneId = Number(session.scene_id);
        const durationMs = Number(session.duration_ms);
        const topBeforeRes = await client.query(
          `
          SELECT duration_ms
          FROM scores
          WHERE scene_id = $1
          ORDER BY duration_ms ASC, created_at ASC, id ASC
          LIMIT $2
        `,
          [sceneId, maxLeaderboardSize],
        );

        if (
          topBeforeRes.rows.length >= maxLeaderboardSize &&
          durationMs >= Number(topBeforeRes.rows[maxLeaderboardSize - 1].duration_ms)
        ) {
          await client.query('ROLLBACK');
          return { error: 'NOT_QUALIFIED' };
        }

        const insertRes = await client.query(
          `
          INSERT INTO scores (scene_id, session_id, player_name, duration_ms, created_at)
          VALUES ($1, $2, $3, $4, $5)
          RETURNING id
        `,
          [sceneId, sessionId, playerName, durationMs, createdAt],
        );

        await client.query('UPDATE game_sessions SET score_submitted = TRUE WHERE id = $1', [
          sessionId,
        ]);

        const leaderboardRes = await client.query(
          `
          SELECT id, player_name, duration_ms, created_at
          FROM scores
          WHERE scene_id = $1
          ORDER BY duration_ms ASC, created_at ASC, id ASC
          LIMIT $2
        `,
          [sceneId, maxLeaderboardSize],
        );

        await client.query('COMMIT');

        const insertedId = Number(insertRes.rows[0].id);
        const leaderboard = leaderboardRes.rows.map((row, index) => ({
          id: Number(row.id),
          rank: index + 1,
          playerName: row.player_name,
          durationMs: Number(row.duration_ms),
          createdAt: Number(row.created_at),
        }));

        const saved = leaderboard.find((entry) => entry.id === insertedId) || {
          id: insertedId,
          rank: leaderboard.length,
          playerName,
          durationMs,
          createdAt,
        };

        return { score: saved, leaderboard };
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },

    async close() {
      await pool.end();
    },
  };
}
