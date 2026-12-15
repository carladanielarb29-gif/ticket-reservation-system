import type { TransactionRunner } from './postgres';

export interface Migration {
  id: string;
  sql: string;
}

// Arbitrary constant so concurrent migration runs (two containers booting at once) queue up instead of colliding.
const MIGRATION_LOCK_KEY = 72_410_001;

export const migrations: Migration[] = [
  {
    id: '001_initial_schema',
    sql: `
      CREATE TABLE events (
        id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        name        text        NOT NULL,
        starts_at   timestamptz NOT NULL,
        location    text        NOT NULL,
        description text        NOT NULL,
        created_at  timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE ticket_tiers (
        id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        event_id    uuid    NOT NULL REFERENCES events (id) ON DELETE CASCADE,
        name        text    NOT NULL,
        price_cents integer NOT NULL CHECK (price_cents >= 0),
        capacity    integer NOT NULL CHECK (capacity >= 0),
        created_at  timestamptz NOT NULL DEFAULT now(),
        UNIQUE (event_id, name)
      );

      CREATE INDEX ticket_tiers_event_id_idx ON ticket_tiers (event_id);

      CREATE TABLE reservations (
        id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tier_id          uuid    NOT NULL REFERENCES ticket_tiers (id),
        quantity         integer NOT NULL CHECK (quantity > 0),
        unit_price_cents integer NOT NULL CHECK (unit_price_cents >= 0),
        customer_name    text    NOT NULL,
        customer_email   text    NOT NULL,
        status           text    NOT NULL DEFAULT 'held'
                         CHECK (status IN ('held', 'confirmed', 'cancelled', 'expired')),
        expires_at       timestamptz NOT NULL,
        -- Id of the order document in MongoDB. Only set once the reservation is confirmed.
        order_id         uuid UNIQUE,
        created_at       timestamptz NOT NULL DEFAULT now(),
        updated_at       timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT reservations_order_matches_status
          CHECK ((status = 'confirmed') = (order_id IS NOT NULL))
      );

      -- Availability only ever sums rows that still consume tickets, so the index skips the rest.
      CREATE INDEX reservations_live_by_tier_idx
        ON reservations (tier_id, status, expires_at)
        WHERE status IN ('held', 'confirmed');

      -- Used by the sweeper to find holds that have lapsed.
      CREATE INDEX reservations_held_expiry_idx
        ON reservations (expires_at)
        WHERE status = 'held';
    `,
  },
];

/**
 * Applies any migration that hasn't run yet. Everything happens in one
 * transaction (Postgres DDL is transactional), so a failed migration leaves
 * the schema exactly as it was. Returns the ids that were applied.
 */
export async function runMigrations(
  runInTransaction: TransactionRunner,
  list: Migration[] = migrations,
): Promise<string[]> {
  return runInTransaction(async (tx) => {
    await tx.query('SELECT pg_advisory_xact_lock($1)', [MIGRATION_LOCK_KEY]);
    await tx.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id         text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `);

    const { rows } = await tx.query<{ id: string }>('SELECT id FROM schema_migrations');
    const applied = new Set(rows.map((row) => row.id));
    const pending = list.filter((migration) => !applied.has(migration.id));

    for (const migration of pending) {
      await tx.query(migration.sql);
      await tx.query('INSERT INTO schema_migrations (id) VALUES ($1)', [migration.id]);
    }

    return pending.map((migration) => migration.id);
  });
}
