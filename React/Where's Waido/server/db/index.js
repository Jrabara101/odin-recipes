import path from 'node:path';
import process from 'node:process';
import { SCENES_DATA } from '../data/scenes.js';
import { createPostgresAdapter } from './postgresAdapter.js';
import { createSqliteAdapter } from './sqliteAdapter.js';

export class DatabaseConfigurationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'DatabaseConfigurationError';
    this.statusCode = 503;
  }
}

let singletonPromise = null;

export async function createRepository({
  databaseUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL || '',
  sqlitePath = path.resolve(process.cwd(), 'data', 'waldo.sqlite'),
  isVercel = Boolean(process.env.VERCEL),
  scenesData = SCENES_DATA,
} = {}) {
  let adapter;
  if (databaseUrl) {
    adapter = createPostgresAdapter({ connectionString: databaseUrl });
  } else if (isVercel) {
    throw new DatabaseConfigurationError(
      'Database not configured on Vercel. Attach a Neon Postgres database (DATABASE_URL or POSTGRES_URL) in your Vercel project settings and redeploy.',
    );
  } else {
    adapter = await createSqliteAdapter({ dbPath: sqlitePath });
  }

  await adapter.init(scenesData);
  return adapter;
}

export function getSharedRepository() {
  if (!singletonPromise) {
    singletonPromise = createRepository().catch((err) => {
      singletonPromise = null;
      throw err;
    });
  }
  return singletonPromise;
}

export function resetSharedRepositoryForTests() {
  singletonPromise = null;
}
