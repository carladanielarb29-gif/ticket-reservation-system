import type { Queryable } from '../db/postgres';

export type ReservationStatus = 'held' | 'confirmed' | 'cancelled' | 'expired';

export interface ReservationRecord {
  id: string;
  tierId: string;
  tierName: string;
  eventId: string;
  eventName: string;
  eventStartsAt: Date;
  eventLocation: string;
  quantity: number;
  unitPriceCents: number;
  customerName: string;
  customerEmail: string;
  /** Effective status: a `held` row past its expiry is reported as `expired`. */
  status: ReservationStatus;
  expiresAt: Date;
  orderId: string | null;
  createdAt: Date;
}

export interface NewReservation {
  tierId: string;
  quantity: number;
  unitPriceCents: number;
  customerName: string;
  customerEmail: string;
  holdDurationSeconds: number;
}

const SELECT_RESERVATION = `
  SELECT r.id,
         r.tier_id          AS "tierId",
         t.name             AS "tierName",
         e.id               AS "eventId",
         e.name             AS "eventName",
         e.starts_at        AS "eventStartsAt",
         e.location         AS "eventLocation",
         r.quantity,
         r.unit_price_cents AS "unitPriceCents",
         r.customer_name    AS "customerName",
         r.customer_email   AS "customerEmail",
         CASE WHEN r.status = 'held' AND r.expires_at <= now() THEN 'expired' ELSE r.status END AS status,
         r.expires_at       AS "expiresAt",
         r.order_id         AS "orderId",
         r.created_at       AS "createdAt"
    FROM reservations r
    JOIN ticket_tiers t ON t.id = r.tier_id
    JOIN events e       ON e.id = t.event_id`;

export class ReservationRepository {
  /** Expiry is computed from the database clock so every node agrees on when a hold lapses. */
  async create(db: Queryable, input: NewReservation): Promise<string> {
    const { rows } = await db.query<{ id: string }>(
      `INSERT INTO reservations (tier_id, quantity, unit_price_cents, customer_name, customer_email, expires_at)
       VALUES ($1, $2, $3, $4, $5, now() + $6::int * interval '1 second')
       RETURNING id`,
      [
        input.tierId,
        input.quantity,
        input.unitPriceCents,
        input.customerName,
        input.customerEmail,
        input.holdDurationSeconds,
      ],
    );
    return rows[0].id;
  }

  async findById(db: Queryable, id: string): Promise<ReservationRecord | null> {
    const { rows } = await db.query<ReservationRecord>(`${SELECT_RESERVATION} WHERE r.id = $1`, [id]);
    return rows[0] ?? null;
  }

  /** Same as findById but locks the reservation row until the transaction ends. */
  async findByIdForUpdate(db: Queryable, id: string): Promise<ReservationRecord | null> {
    const { rows } = await db.query<ReservationRecord>(`${SELECT_RESERVATION} WHERE r.id = $1 FOR UPDATE OF r`, [id]);
    return rows[0] ?? null;
  }

  async markConfirmed(db: Queryable, id: string, orderId: string): Promise<void> {
    const { rowCount } = await db.query(
      `UPDATE reservations
          SET status = 'confirmed', order_id = $2, updated_at = now()
        WHERE id = $1 AND status = 'held' AND expires_at > now()`,
      [id, orderId],
    );
    // The caller holds the row lock and already checked the status, so this is a "should never happen" guard.
    if (rowCount !== 1) {
      throw new Error(`Reservation ${id} could not be confirmed: it is no longer an active hold`);
    }
  }

  async markCancelled(db: Queryable, id: string): Promise<void> {
    const { rowCount } = await db.query(
      `UPDATE reservations
          SET status = 'cancelled', updated_at = now()
        WHERE id = $1 AND status = 'held' AND expires_at > now()`,
      [id],
    );
    if (rowCount !== 1) {
      throw new Error(`Reservation ${id} could not be cancelled: it is no longer an active hold`);
    }
  }

  /**
   * Flips lapsed holds to `expired`. This is housekeeping only - availability
   * already ignores them - but it keeps the stored status honest for reporting.
   */
  async expireLapsedHolds(db: Queryable): Promise<number> {
    const { rowCount } = await db.query(
      `UPDATE reservations
          SET status = 'expired', updated_at = now()
        WHERE status = 'held' AND expires_at <= now()`,
    );
    return rowCount ?? 0;
  }
}
