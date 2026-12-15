import { ORDER_ID, RESERVATION_ID, TIER_ID, createFakeDb, makeReservation } from '../testing/fixtures';
import { ReservationRepository } from './reservationRepository';

const repo = new ReservationRepository();

describe('ReservationRepository', () => {
  describe('create', () => {
    it('inserts a hold whose expiry is based on the database clock', async () => {
      const { db, query } = createFakeDb([{ id: RESERVATION_ID }]);

      const id = await repo.create(db, {
        tierId: TIER_ID,
        quantity: 2,
        unitPriceCents: 15000,
        customerName: 'Ada',
        customerEmail: 'ada@example.com',
        holdDurationSeconds: 600,
      });

      expect(id).toBe(RESERVATION_ID);
      const [sql, params] = query.mock.calls[0];
      expect(sql).toContain("now() + $6::int * interval '1 second'");
      expect(params).toEqual([TIER_ID, 2, 15000, 'Ada', 'ada@example.com', 600]);
    });
  });

  describe('findById', () => {
    it('reports a lapsed hold as expired even before the sweeper runs', async () => {
      const { db, query } = createFakeDb([makeReservation()]);

      await repo.findById(db, RESERVATION_ID);

      expect(query.mock.calls[0][0]).toContain(
        "CASE WHEN r.status = 'held' AND r.expires_at <= now() THEN 'expired' ELSE r.status END",
      );
    });

    it('returns null when missing', async () => {
      const { db } = createFakeDb([]);
      await expect(repo.findById(db, RESERVATION_ID)).resolves.toBeNull();
    });
  });

  it('findByIdForUpdate locks only the reservation row', async () => {
    const { db, query } = createFakeDb([makeReservation()]);

    await expect(repo.findByIdForUpdate(db, RESERVATION_ID)).resolves.toEqual(makeReservation());
    expect(query.mock.calls[0][0]).toMatch(/FOR UPDATE OF r$/);
  });

  describe('markConfirmed', () => {
    it('attaches the order id to an active hold', async () => {
      const { db, query } = createFakeDb([], 1);

      await repo.markConfirmed(db, RESERVATION_ID, ORDER_ID);

      const [sql, params] = query.mock.calls[0];
      expect(sql).toContain("SET status = 'confirmed', order_id = $2");
      expect(sql).toContain("status = 'held' AND expires_at > now()");
      expect(params).toEqual([RESERVATION_ID, ORDER_ID]);
    });

    it('throws when no active hold was updated', async () => {
      const { db } = createFakeDb([], 0);
      await expect(repo.markConfirmed(db, RESERVATION_ID, ORDER_ID)).rejects.toThrow(/no longer an active hold/);
    });
  });

  describe('markCancelled', () => {
    it('cancels an active hold', async () => {
      const { db, query } = createFakeDb([], 1);

      await repo.markCancelled(db, RESERVATION_ID);

      expect(query.mock.calls[0][0]).toContain("SET status = 'cancelled'");
    });

    it('throws when no active hold was updated', async () => {
      const { db } = createFakeDb([], 0);
      await expect(repo.markCancelled(db, RESERVATION_ID)).rejects.toThrow(/no longer an active hold/);
    });
  });

  it('expireLapsedHolds returns how many rows were flipped', async () => {
    const { db, query } = createFakeDb([], 4);

    await expect(repo.expireLapsedHolds(db)).resolves.toBe(4);
    expect(query.mock.calls[0][0]).toContain("WHERE status = 'held' AND expires_at <= now()");
  });
});
