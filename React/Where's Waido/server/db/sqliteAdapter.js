import fs from 'node:fs';
import path from 'node:path';

export async function createSqliteAdapter({ dbPath = ':memory:' } = {}) {
  const { DatabaseSync } = await import('node:sqlite');

  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }

  function createTables() {
    db.exec(`
      CREATE TABLE IF NOT EXISTS scenes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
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
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        scene_id INTEGER NOT NULL REFERENCES scenes(id) ON DELETE CASCADE,
        slug TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        avatar_url TEXT NOT NULL,
        x_norm REAL NOT NULL,
        y_norm REAL NOT NULL,
        min_x REAL NOT NULL,
        max_x REAL NOT NULL,
        min_y REAL NOT NULL,
        max_y REAL NOT NULL,
        UNIQUE(scene_id, slug)
      );

      CREATE TABLE IF NOT EXISTS game_sessions (
        id TEXT PRIMARY KEY,
        scene_id INTEGER NOT NULL REFERENCES scenes(id) ON DELETE CASCADE,
        started_at INTEGER NOT NULL,
        finished_at INTEGER,
        duration_ms INTEGER,
        score_submitted INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS session_finds (
        session_id TEXT NOT NULL REFERENCES game_sessions(id) ON DELETE CASCADE,
        character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
        found_at INTEGER NOT NULL,
        PRIMARY KEY (session_id, character_id)
      );

      CREATE TABLE IF NOT EXISTS scores (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        scene_id INTEGER NOT NULL REFERENCES scenes(id) ON DELETE CASCADE,
        session_id TEXT NOT NULL UNIQUE REFERENCES game_sessions(id) ON DELETE CASCADE,
        player_name TEXT NOT NULL,
        duration_ms INTEGER NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_scores_scene_rank
        ON scores(scene_id, duration_ms ASC, created_at ASC);
    `);
  }

  function seedScenes(scenesData) {
    const upsertScene = db.prepare(`
      INSERT INTO scenes (slug, title, subtitle, difficulty, image_url, width, height, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(slug) DO UPDATE SET
        title = excluded.title,
        subtitle = excluded.subtitle,
        difficulty = excluded.difficulty,
        image_url = excluded.image_url,
        width = excluded.width,
        height = excluded.height,
        sort_order = excluded.sort_order
    `);
    const getSceneId = db.prepare('SELECT id FROM scenes WHERE slug = ?');
    const upsertCharacter = db.prepare(`
      INSERT INTO characters (
        scene_id, slug, name, description, avatar_url,
        x_norm, y_norm, min_x, max_x, min_y, max_y
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(scene_id, slug) DO UPDATE SET
        name = excluded.name,
        description = excluded.description,
        avatar_url = excluded.avatar_url,
        x_norm = excluded.x_norm,
        y_norm = excluded.y_norm,
        min_x = excluded.min_x,
        max_x = excluded.max_x,
        min_y = excluded.min_y,
        max_y = excluded.max_y
    `);

    db.exec('BEGIN');
    try {
      for (const scene of scenesData) {
        upsertScene.run(
          scene.slug,
          scene.title,
          scene.subtitle,
          scene.difficulty,
          scene.imageUrl,
          scene.width,
          scene.height,
          scene.sortOrder,
        );
        const sceneRow = getSceneId.get(scene.slug);
        for (const ch of scene.characters) {
          upsertCharacter.run(
            sceneRow.id,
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
          );
        }
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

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
    dialect: 'sqlite',

    async init(scenesData) {
      createTables();
      seedScenes(scenesData);
    },

    async listScenes() {
      const sceneRows = db
        .prepare(
          `
          SELECT s.*,
            (SELECT MIN(sc.duration_ms) FROM scores sc WHERE sc.scene_id = s.id) AS best_time_ms
          FROM scenes s
          ORDER BY s.sort_order ASC, s.id ASC
        `,
        )
        .all();

      const charStmt = db.prepare(
        'SELECT id, slug, name, description, avatar_url FROM characters WHERE scene_id = ? ORDER BY id ASC',
      );

      return sceneRows.map((row) => {
        const chars = charStmt.all(row.id).map(mapPublicCharacter);
        return mapScene(row, chars, row.best_time_ms);
      });
    },

    async getPublicSceneBySlug(slug) {
      const row = db
        .prepare(
          `
          SELECT s.*,
            (SELECT MIN(sc.duration_ms) FROM scores sc WHERE sc.scene_id = s.id) AS best_time_ms
          FROM scenes s
          WHERE s.slug = ?
        `,
        )
        .get(slug);
      if (!row) return null;

      const chars = db
        .prepare(
          'SELECT id, slug, name, description, avatar_url FROM characters WHERE scene_id = ? ORDER BY id ASC',
        )
        .all(row.id)
        .map(mapPublicCharacter);

      return mapScene(row, chars, row.best_time_ms);
    },

    async getTargetCharacter(sceneId, characterId) {
      const row = db
        .prepare('SELECT * FROM characters WHERE id = ? AND scene_id = ?')
        .get(characterId, sceneId);
      return row ? mapTargetCharacter(row) : null;
    },

    async countSceneCharacters(sceneId) {
      const row = db
        .prepare('SELECT COUNT(*) AS count FROM characters WHERE scene_id = ?')
        .get(sceneId);
      return Number(row.count);
    },

    async createGameSession({ id, sceneId, startedAt }) {
      db.prepare(
        'INSERT INTO game_sessions (id, scene_id, started_at, score_submitted) VALUES (?, ?, ?, 0)',
      ).run(id, sceneId, startedAt);
      return { id, sceneId, startedAt };
    },

    async getGameSession(sessionId) {
      const row = db
        .prepare(
          `
          SELECT gs.*, s.slug AS scene_slug
          FROM game_sessions gs
          JOIN scenes s ON s.id = gs.scene_id
          WHERE gs.id = ?
        `,
        )
        .get(sessionId);
      if (!row) return null;

      const finds = db
        .prepare('SELECT character_id FROM session_finds WHERE session_id = ? ORDER BY found_at ASC')
        .all(sessionId)
        .map((r) => Number(r.character_id));

      return {
        id: row.id,
        sceneId: Number(row.scene_id),
        sceneSlug: row.scene_slug,
        startedAt: Number(row.started_at),
        finishedAt: row.finished_at === null ? null : Number(row.finished_at),
        durationMs: row.duration_ms === null ? null : Number(row.duration_ms),
        scoreSubmitted: Boolean(row.score_submitted),
        foundCharacterIds: finds,
      };
    },

    async recordFind({ sessionId, characterId, foundAt }) {
      db.prepare(
        'INSERT OR IGNORE INTO session_finds (session_id, character_id, found_at) VALUES (?, ?, ?)',
      ).run(sessionId, characterId, foundAt);

      return db
        .prepare('SELECT character_id FROM session_finds WHERE session_id = ? ORDER BY found_at ASC')
        .all(sessionId)
        .map((r) => Number(r.character_id));
    },

    async completeGameSession({ sessionId, finishedAt, durationMs }) {
      db.prepare(
        `
        UPDATE game_sessions
        SET finished_at = ?, duration_ms = ?
        WHERE id = ? AND finished_at IS NULL
      `,
      ).run(finishedAt, durationMs, sessionId);

      const row = db
        .prepare('SELECT finished_at, duration_ms FROM game_sessions WHERE id = ?')
        .get(sessionId);

      return {
        finishedAt: Number(row.finished_at),
        durationMs: Number(row.duration_ms),
      };
    },

    async getTopScores(sceneId, limit = 10) {
      const rows = db
        .prepare(
          `
          SELECT id, player_name, duration_ms, created_at
          FROM scores
          WHERE scene_id = ?
          ORDER BY duration_ms ASC, created_at ASC, id ASC
          LIMIT ?
        `,
        )
        .all(sceneId, limit);

      return rows.map((row, index) => ({
        id: Number(row.id),
        rank: index + 1,
        playerName: row.player_name,
        durationMs: Number(row.duration_ms),
        createdAt: Number(row.created_at),
      }));
    },

    async submitScore({ sessionId, playerName, createdAt, maxLeaderboardSize = 10 }) {
      db.exec('BEGIN IMMEDIATE');
      try {
        const session = db
          .prepare('SELECT * FROM game_sessions WHERE id = ?')
          .get(sessionId);

        if (!session) {
          db.exec('ROLLBACK');
          return { error: 'NOT_FOUND' };
        }
        if (session.finished_at === null || session.duration_ms === null) {
          db.exec('ROLLBACK');
          return { error: 'NOT_COMPLETED' };
        }
        if (session.score_submitted) {
          db.exec('ROLLBACK');
          return { error: 'ALREADY_SUBMITTED' };
        }

        const sceneId = Number(session.scene_id);
        const durationMs = Number(session.duration_ms);
        const topBefore = db
          .prepare(
            `
            SELECT duration_ms
            FROM scores
            WHERE scene_id = ?
            ORDER BY duration_ms ASC, created_at ASC, id ASC
            LIMIT ?
          `,
          )
          .all(sceneId, maxLeaderboardSize);

        if (
          topBefore.length >= maxLeaderboardSize &&
          durationMs >= Number(topBefore[maxLeaderboardSize - 1].duration_ms)
        ) {
          db.exec('ROLLBACK');
          return { error: 'NOT_QUALIFIED' };
        }

        const insertResult = db
          .prepare(
            `
            INSERT INTO scores (scene_id, session_id, player_name, duration_ms, created_at)
            VALUES (?, ?, ?, ?, ?)
          `,
          )
          .run(sceneId, sessionId, playerName, durationMs, createdAt);

        db.prepare('UPDATE game_sessions SET score_submitted = 1 WHERE id = ?').run(sessionId);

        const leaderboardRows = db
          .prepare(
            `
            SELECT id, player_name, duration_ms, created_at
            FROM scores
            WHERE scene_id = ?
            ORDER BY duration_ms ASC, created_at ASC, id ASC
            LIMIT ?
          `,
          )
          .all(sceneId, maxLeaderboardSize);

        db.exec('COMMIT');

        const insertedId = Number(insertResult.lastInsertRowid);
        const leaderboard = leaderboardRows.map((row, index) => ({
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
        try {
          db.exec('ROLLBACK');
        } catch {
          // ignore rollback error
        }
        throw err;
      }
    },

    async close() {
      db.close();
    },
  };
}
