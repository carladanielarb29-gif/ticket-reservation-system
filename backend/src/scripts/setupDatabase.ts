/**
 * One-shot setup: schema migrations, Mongo indexes and seed data.
 * Docker Compose runs this in the `db-setup` service before the API starts.
 */
import { loadConfig } from '../config';
import { runMigrations } from '../db/migrations';
import { connectMongo } from '../db/mongo';
import { createPool, createTransactionRunner } from '../db/postgres';
import { seedDatabase } from '../db/seed';
import { OrderRepository } from '../repositories/orderRepository';

async function main(): Promise<void> {
  const config = loadConfig();
  const pool = createPool(config.databaseUrl);
  const runInTransaction = createTransactionRunner(pool);
  const mongo = await connectMongo(config.mongoUrl, config.mongoDbName);

  try {
    const applied = await runMigrations(runInTransaction);
    console.log(applied.length > 0 ? `Applied migrations: ${applied.join(', ')}` : 'Schema already up to date');

    await OrderRepository.fromDb(mongo.db).ensureIndexes();
    console.log('Mongo indexes in place');

    await seedDatabase(runInTransaction);
    console.log('Seed data in place');
  } finally {
    await Promise.allSettled([pool.end(), mongo.client.close()]);
  }
}

main().catch((err) => {
  console.error('Database setup failed', err);
  process.exit(1);
});
