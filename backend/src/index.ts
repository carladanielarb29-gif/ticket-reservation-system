import { createApp } from './app';
import { loadConfig } from './config';
import { createContainer } from './container';
import { connectMongo } from './db/mongo';
import { createPool } from './db/postgres';

async function main(): Promise<void> {
  const config = loadConfig();

  const pool = createPool(config.databaseUrl);
  const mongo = await connectMongo(config.mongoUrl, config.mongoDbName);
  const container = createContainer({
    pool,
    mongoDb: mongo.db,
    holdDurationSeconds: config.holdDurationSeconds,
  });

  // Idempotent, and cheap enough to repeat here in case the setup step was skipped in local dev.
  await container.orders.ensureIndexes();

  const app = createApp(container, { corsOrigins: config.corsOrigins });
  const server = app.listen(config.port, () => {
    console.log(`API listening on http://localhost:${config.port}`);
  });

  const stopMaintenance = container.maintenanceService.start(config.sweepIntervalMs);

  const shutdown = (signal: string) => {
    console.log(`${signal} received, shutting down`);
    stopMaintenance();
    server.close(async () => {
      await Promise.allSettled([pool.end(), mongo.client.close()]);
      process.exit(0);
    });
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((err) => {
  console.error('Failed to start the API', err);
  process.exit(1);
});
