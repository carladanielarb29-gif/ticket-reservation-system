export interface AppConfig {
  port: number;
  databaseUrl: string;
  mongoUrl: string;
  mongoDbName: string;
  /** How long a hold blocks tickets before it lapses. The spec says 10 minutes. */
  holdDurationSeconds: number;
  /** How often the background job marks lapsed holds and tidies up half-written orders. */
  sweepIntervalMs: number;
  corsOrigins: string[];
}

function readPositiveInt(env: NodeJS.ProcessEnv, name: string, fallback: number): number {
  const raw = env[name];
  if (raw === undefined || raw.trim() === '') return fallback;

  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive integer, got "${raw}"`);
  }
  return value;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return {
    port: readPositiveInt(env, 'PORT', 3000),
    databaseUrl: env.DATABASE_URL ?? 'postgres://tickets:tickets@localhost:5432/tickets',
    mongoUrl: env.MONGO_URL ?? 'mongodb://localhost:27017',
    mongoDbName: env.MONGO_DB_NAME ?? 'tickets',
    holdDurationSeconds: readPositiveInt(env, 'HOLD_DURATION_SECONDS', 600),
    sweepIntervalMs: readPositiveInt(env, 'SWEEP_INTERVAL_MS', 30_000),
    corsOrigins: (env.CORS_ORIGINS ?? 'http://localhost:5173')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  };
}
