import type { Queryable } from '../db/postgres';
import type { TierUsageCounts } from '../utils/availability';

export interface TierRecord {
  id: string;
  eventId: string;
  name: string;
  priceCents: number;
  capacity: number;
}

export type TierUsage = TierRecord & TierUsageCounts;

const TIER_COLUMNS = `t.id, t.event_id AS "eventId", t.name, t.price_cents AS "priceCents", t.capacity`;

// A hold stops counting the moment expires_at passes, whether or not the sweeper
// has flipped its status yet. That's what keeps availability correct without
// depending on a background job.
const USAGE_QUERY = `
  SELECT ${TIER_COLUMNS},
         COALESCE(SUM(r.quantity) FILTER (WHERE r.status = 'confirmed'), 0)::int AS "confirmedQuantity",
         COALESCE(SUM(r.quantity) FILTER (WHERE r.status = 'held' AND r.expires_at > now()), 0)::int AS "heldQuantity"
    FROM ticket_tiers t
    LEFT JOIN reservations r
           ON r.tier_id = t.id
          AND r.status IN ('held', 'confirmed')`;

export class TierRepository {
  async findUsageByEventIds(db: Queryable, eventIds: string[]): Promise<TierUsage[]> {
    if (eventIds.length === 0) return [];

    const { rows } = await db.query<TierUsage>(
      `${USAGE_QUERY}
        WHERE t.event_id = ANY($1::uuid[])
        GROUP BY t.id
        ORDER BY t.price_cents DESC, t.name ASC`,
      [eventIds],
    );
    return rows;
  }

  async getUsage(db: Queryable, tierId: string): Promise<TierUsage | null> {
    const { rows } = await db.query<TierUsage>(`${USAGE_QUERY} WHERE t.id = $1 GROUP BY t.id`, [tierId]);
    return rows[0] ?? null;
  }

  /**
   * Takes a row lock on the tier for the rest of the transaction.
   *
   * Every new hold goes through this lock, so two requests for the same tier
   * run their "check availability, then insert" one after the other instead
   * of both reading the same free seats. Requests for other tiers don't wait.
   *
   * Returns null when the tier doesn't exist or belongs to a different event.
   */
  async lockForEvent(db: Queryable, eventId: string, tierId: string): Promise<TierRecord | null> {
    const { rows } = await db.query<TierRecord>(
      `SELECT ${TIER_COLUMNS} FROM ticket_tiers t WHERE t.id = $1 AND t.event_id = $2 FOR UPDATE`,
      [tierId, eventId],
    );
    return rows[0] ?? null;
  }
}
