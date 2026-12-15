import { loadConfig } from './config';

describe('loadConfig', () => {
  it('falls back to sensible local defaults', () => {
    expect(loadConfig({})).toEqual({
      port: 3000,
      databaseUrl: 'postgres://tickets:tickets@localhost:5432/tickets',
      mongoUrl: 'mongodb://localhost:27017',
      mongoDbName: 'tickets',
      holdDurationSeconds: 600,
      sweepIntervalMs: 30_000,
      corsOrigins: ['http://localhost:5173'],
    });
  });

  it('reads values from the environment', () => {
    const config = loadConfig({
      PORT: '4000',
      DATABASE_URL: 'postgres://x',
      MONGO_URL: 'mongodb://y',
      MONGO_DB_NAME: 'other',
      HOLD_DURATION_SECONDS: '60',
      SWEEP_INTERVAL_MS: '1000',
      CORS_ORIGINS: 'http://a.test, http://b.test',
    });

    expect(config).toMatchObject({
      port: 4000,
      databaseUrl: 'postgres://x',
      mongoUrl: 'mongodb://y',
      mongoDbName: 'other',
      holdDurationSeconds: 60,
      sweepIntervalMs: 1000,
      corsOrigins: ['http://a.test', 'http://b.test'],
    });
  });

  it.each(['abc', '0', '-5', '1.5'])('rejects %p as a hold duration', (value) => {
    expect(() => loadConfig({ HOLD_DURATION_SECONDS: value })).toThrow(/HOLD_DURATION_SECONDS/);
  });
});
