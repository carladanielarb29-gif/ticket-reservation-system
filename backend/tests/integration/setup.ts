import type { Express } from 'express';
import type { Db, MongoClient } from 'mongodb';
import type { Pool } from 'pg';

import { createApp } from '../../src/app';
import { createContainer, type Container } from '../../src/container';
import { runMigrations } from '../../src/db/migrations';
import { connectMongo } from '../../src/db/mongo';
import { createPool, createTransactionRunner } from '../../src/db/postgres';
import { seedDatabase } from '../../src/db/seed';

export interface TestContext {
  app: Express;
  pool: Pool;
  mongoClient: MongoClient;
  mongoDb: Db;
  container: Container;
}

// Separate databases from the dev ones, so running the suite never wipes your local data.
const DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgres://tickets:tickets@localhost:5432/tickets_test';
const MONGO_URL = process.env.TEST_MONGO_URL ?? 'mongodb://localhost:27017';
const MONGO_DB_NAME = process.env.TEST_MONGO_DB_NAME ?? 'tickets_test';

export async function startTestContext(): Promise<TestContext> {
  const pool = createPool(DATABASE_URL);
  await runMigrations(createTransactionRunner(pool));

  const { client: mongoClient, db: mongoDb } = await connectMongo(MONGO_URL, MONGO_DB_NAME);
  const container = createContainer({ pool, mongoDb, holdDurationSeconds: 600 });
  await container.orders.ensureIndexes();

  const app = createApp(container, { corsOrigins: ['*'], logger: { error: () => undefined } });
  return { app, pool, mongoClient, mongoDb, container };
}

export async function resetData(ctx: TestContext): Promise<void> {
  await ctx.pool.query('TRUNCATE reservations, ticket_tiers, events CASCADE');
  await ctx.mongoDb.collection('orders').deleteMany({});
  await seedDatabase(createTransactionRunner(ctx.pool));
}

export async function stopTestContext(ctx: TestContext | undefined): Promise<void> {
  if (!ctx) return;
  await Promise.allSettled([ctx.pool.end(), ctx.mongoClient.close()]);
}

/** Moves a hold's expiry into the past, as if ten minutes had gone by. */
export async function expireReservation(ctx: TestContext, reservationId: string): Promise<void> {
  await ctx.pool.query(`UPDATE reservations SET expires_at = now() - interval '1 second' WHERE id = $1`, [
    reservationId,
  ]);
}
