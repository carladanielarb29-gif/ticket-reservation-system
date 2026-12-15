import type { TransactionRunner } from './postgres';
import { seedEvents, type SeedEvent } from './seedData';

/**
 * Inserts the reference events and tiers. Safe to run on every boot:
 * existing rows are left alone (ON CONFLICT DO NOTHING), so re-seeding never
 * touches reservations or resets anything a user did.
 */
export async function seedDatabase(
  runInTransaction: TransactionRunner,
  events: SeedEvent[] = seedEvents,
): Promise<void> {
  await runInTransaction(async (tx) => {
    for (const event of events) {
      await tx.query(
        `INSERT INTO events (id, name, starts_at, location, description)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (id) DO NOTHING`,
        [event.id, event.name, event.startsAt, event.location, event.description],
      );

      for (const tier of event.tiers) {
        await tx.query(
          `INSERT INTO ticket_tiers (id, event_id, name, price_cents, capacity)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (id) DO NOTHING`,
          [tier.id, event.id, tier.name, tier.priceCents, tier.capacity],
        );
      }
    }
  });
}
