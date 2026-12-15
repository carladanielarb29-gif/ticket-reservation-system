/**
 * End-to-end checks of the reservation flow against real PostgreSQL and MongoDB.
 * These are the tests that prove the SQL (locking, availability aggregate,
 * expiry) actually behaves - the unit tests can only prove we *send* it.
 */
import request from 'supertest';

import { seedEvents } from '../../src/db/seedData';
import { expireReservation, resetData, startTestContext, stopTestContext, type TestContext } from './setup';

const summer = seedEvents[0];
const vip = summer.tiers[0]; // capacity 50
const comedy = seedEvents[2];
const frontRow = comedy.tiers[0]; // capacity 20

let ctx: TestContext;

beforeAll(async () => {
  ctx = await startTestContext();
});

beforeEach(async () => {
  await resetData(ctx);
});

afterAll(async () => {
  await stopTestContext(ctx);
});

function reserve(overrides: Record<string, unknown> = {}) {
  return request(ctx.app)
    .post('/reservations')
    .send({
      eventId: summer.id,
      tierId: vip.id,
      quantity: 2,
      customerName: 'Ada Lovelace',
      customerEmail: 'ada@example.com',
      ...overrides,
    });
}

async function availabilityOf(eventId: string, tierId: string): Promise<number> {
  const res = await request(ctx.app).get(`/events/${eventId}`).expect(200);
  return res.body.tiers.find((tier: { id: string }) => tier.id === tierId).available;
}

describe('GET /events', () => {
  it('returns the four seeded events with full availability', async () => {
    const res = await request(ctx.app).get('/events').expect(200);

    expect(res.body).toHaveLength(4);
    const festival = res.body.find((event: { id: string }) => event.id === summer.id);
    expect(festival.tiers).toEqual([
      { id: vip.id, name: 'VIP', priceCents: 15000, capacity: 50, available: 50 },
      expect.objectContaining({ name: 'General Admission', available: 500 }),
      expect.objectContaining({ name: 'Early Bird', available: 100 }),
    ]);
    expect(festival.totalAvailable).toBe(650);
  });

  it('returns 404 for an event that does not exist', async () => {
    await request(ctx.app).get('/events/00000000-0000-4000-8000-000000000000').expect(404);
  });
});

describe('reservation lifecycle', () => {
  it('creating a reservation decreases tier availability', async () => {
    const res = await reserve({ quantity: 3 }).expect(201);

    expect(res.body).toMatchObject({ status: 'held', quantity: 3, totalPriceCents: 45000 });
    expect(new Date(res.body.expiresAt).getTime()).toBeGreaterThan(Date.now() + 9 * 60_000);
    expect(await availabilityOf(summer.id, vip.id)).toBe(47);
  });

  it('cannot reserve more tickets than are currently available', async () => {
    await reserve({ quantity: 45 }).expect(201);

    const res = await reserve({ quantity: 6 }).expect(409);

    expect(res.body.error).toMatchObject({ code: 'INSUFFICIENT_AVAILABILITY', available: 5, requested: 6 });
    expect(await availabilityOf(summer.id, vip.id)).toBe(5);
  });

  it('confirming a reservation creates a permanent order', async () => {
    const { body: hold } = await reserve({ quantity: 2 }).expect(201);

    const res = await request(ctx.app).post(`/reservations/${hold.id}/confirm`).expect(200);

    expect(res.body).toMatchObject({
      reservationId: hold.id,
      status: 'confirmed',
      quantity: 2,
      totalPriceCents: 30000,
      event: { id: summer.id, name: summer.name },
      tier: { id: vip.id, name: 'VIP' },
      customer: { name: 'Ada Lovelace', email: 'ada@example.com' },
    });

    const stored = await ctx.mongoDb.collection('orders').findOne({ reservationId: hold.id });
    expect(stored).toMatchObject({ _id: res.body.id, status: 'confirmed' });

    const reservation = await request(ctx.app).get(`/reservations/${hold.id}`).expect(200);
    expect(reservation.body).toMatchObject({ status: 'confirmed', orderId: res.body.id, order: { id: res.body.id } });

    // Confirmed tickets stay out of stock - they just move from "held" to "sold".
    expect(await availabilityOf(summer.id, vip.id)).toBe(48);
  });

  it('confirming an expired reservation returns 410', async () => {
    const { body: hold } = await reserve().expect(201);
    await expireReservation(ctx, hold.id);

    const res = await request(ctx.app).post(`/reservations/${hold.id}/confirm`).expect(410);

    expect(res.body.error.code).toBe('RESERVATION_EXPIRED');
    expect(await ctx.mongoDb.collection('orders').countDocuments()).toBe(0);
  });

  it('confirming an already-confirmed reservation returns 409', async () => {
    const { body: hold } = await reserve().expect(201);
    await request(ctx.app).post(`/reservations/${hold.id}/confirm`).expect(200);

    const res = await request(ctx.app).post(`/reservations/${hold.id}/confirm`).expect(409);

    expect(res.body.error.code).toBe('RESERVATION_ALREADY_CONFIRMED');
    expect(await ctx.mongoDb.collection('orders').countDocuments({ reservationId: hold.id })).toBe(1);
  });

  it('cancelling a reservation releases the tickets', async () => {
    const { body: hold } = await reserve({ quantity: 10 }).expect(201);
    expect(await availabilityOf(summer.id, vip.id)).toBe(40);

    const res = await request(ctx.app).delete(`/reservations/${hold.id}`).expect(200);

    expect(res.body.message).toMatch(/cancelled/i);
    expect(res.body.reservation.status).toBe('cancelled');
    expect(await availabilityOf(summer.id, vip.id)).toBe(50);
  });

  it('cancelling an already-confirmed reservation returns 409', async () => {
    const { body: hold } = await reserve().expect(201);
    await request(ctx.app).post(`/reservations/${hold.id}/confirm`).expect(200);

    const res = await request(ctx.app).delete(`/reservations/${hold.id}`).expect(409);

    expect(res.body.error.code).toBe('RESERVATION_ALREADY_CONFIRMED');
    expect(await availabilityOf(summer.id, vip.id)).toBe(48);
  });

  it('cancelling an expired reservation returns 409', async () => {
    const { body: hold } = await reserve().expect(201);
    await expireReservation(ctx, hold.id);

    const res = await request(ctx.app).delete(`/reservations/${hold.id}`).expect(409);
    expect(res.body.error.code).toBe('RESERVATION_EXPIRED');
  });

  it('returns 404 when confirming or cancelling an unknown reservation', async () => {
    const unknown = '00000000-0000-4000-8000-000000000000';
    await request(ctx.app).post(`/reservations/${unknown}/confirm`).expect(404);
    await request(ctx.app).delete(`/reservations/${unknown}`).expect(404);
    await request(ctx.app).get(`/reservations/${unknown}`).expect(404);
  });
});

describe('availability calculation', () => {
  it('accounts for confirmed orders and active holds, and ignores expired or cancelled ones', async () => {
    const { body: confirmed } = await reserve({ quantity: 5 }).expect(201);
    await request(ctx.app).post(`/reservations/${confirmed.id}/confirm`).expect(200);

    await reserve({ quantity: 4 }).expect(201); // active hold

    const { body: expired } = await reserve({ quantity: 7 }).expect(201);
    await expireReservation(ctx, expired.id);

    const { body: cancelled } = await reserve({ quantity: 3 }).expect(201);
    await request(ctx.app).delete(`/reservations/${cancelled.id}`).expect(200);

    // 50 - 5 confirmed - 4 held = 41. The expired 7 and cancelled 3 are back on sale.
    expect(await availabilityOf(summer.id, vip.id)).toBe(41);
  });

  it('frees an expired hold immediately, before the sweeper has run', async () => {
    const { body: hold } = await reserve({ quantity: 50 }).expect(201);
    await reserve({ quantity: 1 }).expect(409);

    await expireReservation(ctx, hold.id);

    await reserve({ quantity: 50 }).expect(201);
  });

  it('the sweeper marks lapsed holds as expired without changing availability', async () => {
    const { body: hold } = await reserve({ quantity: 5 }).expect(201);
    await expireReservation(ctx, hold.id);
    const before = await availabilityOf(summer.id, vip.id);

    const report = await ctx.container.maintenanceService.runOnce();

    expect(report.expiredHolds).toBe(1);
    const { rows } = await ctx.pool.query('SELECT status FROM reservations WHERE id = $1', [hold.id]);
    expect(rows[0].status).toBe('expired');
    expect(await availabilityOf(summer.id, vip.id)).toBe(before);
  });
});

describe('overselling under concurrency', () => {
  it('never sells more than capacity when many requests race for the same tier', async () => {
    // Front Row has 20 seats; fire 40 single-ticket requests at once.
    const attempts = await Promise.all(
      Array.from({ length: 40 }, (_, i) =>
        reserve({
          eventId: comedy.id,
          tierId: frontRow.id,
          quantity: 1,
          customerEmail: `fan${i}@example.com`,
        }),
      ),
    );

    const created = attempts.filter((res) => res.status === 201);
    const rejected = attempts.filter((res) => res.status === 409);
    expect(created).toHaveLength(20);
    expect(rejected).toHaveLength(20);
    expect(await availabilityOf(comedy.id, frontRow.id)).toBe(0);

    const { rows } = await ctx.pool.query(
      `SELECT COALESCE(SUM(quantity), 0)::int AS total FROM reservations WHERE tier_id = $1`,
      [frontRow.id],
    );
    expect(rows[0].total).toBe(20);
  });

  it('only one of two concurrent confirmations wins', async () => {
    const { body: hold } = await reserve().expect(201);

    const results = await Promise.all([
      request(ctx.app).post(`/reservations/${hold.id}/confirm`),
      request(ctx.app).post(`/reservations/${hold.id}/confirm`),
    ]);

    expect(results.map((res) => res.status).sort()).toEqual([200, 409]);
    expect(await ctx.mongoDb.collection('orders').countDocuments({ reservationId: hold.id })).toBe(1);
  });
});

describe('validation and missing references', () => {
  it('returns 400 with field-level messages', async () => {
    const res = await reserve({ quantity: -1, customerEmail: 'bad', customerName: '' }).expect(400);

    expect(res.body.error.fields).toEqual({
      quantity: 'quantity must be a positive integer',
      customerName: 'customerName is required',
      customerEmail: 'customerEmail must be a valid email address',
    });
  });

  it('returns 404 for an event that does not exist', async () => {
    const res = await reserve({ eventId: '00000000-0000-4000-8000-000000000000' }).expect(404);
    expect(res.body.error.fields).toHaveProperty('eventId');
  });

  it('returns 404 for a tier that belongs to a different event', async () => {
    const res = await reserve({ tierId: frontRow.id }).expect(404);
    expect(res.body.error.fields).toHaveProperty('tierId');
  });
});

describe('cross-database recovery', () => {
  it('removes a pending order whose Postgres side never committed', async () => {
    const { body: hold } = await reserve().expect(201);
    await ctx.mongoDb.collection('orders').insertOne({
      _id: '11111111-1111-4111-8111-111111111111' as never,
      reservationId: hold.id,
      status: 'pending',
      createdAt: new Date(Date.now() - 5 * 60_000),
    });

    const report = await ctx.container.maintenanceService.runOnce();

    expect(report.ordersRemoved).toBe(1);
    expect(await ctx.mongoDb.collection('orders').countDocuments()).toBe(0);
    // The hold itself is untouched and can still be confirmed normally.
    await request(ctx.app).post(`/reservations/${hold.id}/confirm`).expect(200);
  });
});
