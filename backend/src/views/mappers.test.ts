import { makeEvent, makeOrder, makeReservation, makeTierUsage } from '../testing/fixtures';
import { toEventView, toOrderView, toReservationView, toTierView } from './mappers';

describe('view mappers', () => {
  it('toTierView exposes availability, not raw counts', () => {
    const view = toTierView(makeTierUsage({ capacity: 50, confirmedQuantity: 20, heldQuantity: 5 }));
    expect(view).toEqual({ id: expect.any(String), name: 'VIP', priceCents: 15000, capacity: 50, available: 25 });
  });

  it('toEventView sums availability across tiers', () => {
    const view = toEventView(makeEvent(), [
      makeTierUsage({ capacity: 10, heldQuantity: 4 }),
      makeTierUsage({ capacity: 5, confirmedQuantity: 5 }),
    ]);
    expect(view.totalAvailable).toBe(6);
    expect(view.startsAt).toBe('2026-10-10T18:00:00.000Z');
  });

  it('toReservationView computes the total and nests related data', () => {
    const view = toReservationView(makeReservation({ quantity: 3, unitPriceCents: 4500 }));
    expect(view).toMatchObject({
      totalPriceCents: 13500,
      currency: 'USD',
      event: { name: 'Summer Music Festival' },
      tier: { name: 'VIP' },
      customer: { email: 'ada@example.com' },
      expiresAt: '2026-12-14T12:10:00.000Z',
      orderId: null,
    });
  });

  it('toOrderView renames _id and serialises dates', () => {
    const view = toOrderView(makeOrder({ confirmedAt: new Date('2026-12-14T12:06:00Z') }));
    expect(view).toMatchObject({
      id: makeOrder()._id,
      event: { startsAt: '2026-10-10T18:00:00.000Z' },
      confirmedAt: '2026-12-14T12:06:00.000Z',
    });
    expect(view).not.toHaveProperty('_id');
  });

  it('toOrderView keeps confirmedAt null for pending orders', () => {
    expect(toOrderView(makeOrder()).confirmedAt).toBeNull();
  });
});
