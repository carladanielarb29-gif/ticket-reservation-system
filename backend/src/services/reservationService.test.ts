import { ConflictError, GoneError, NotFoundError } from '../errors/AppError';
import {
  EVENT_ID,
  ORDER_ID,
  RESERVATION_ID,
  TIER_ID,
  createFakeDb,
  createFakeTransactionRunner,
  createMockRepositories,
  makeEvent,
  makeOrder,
  makeReservation,
  makeTier,
  makeTierUsage,
} from '../testing/fixtures';
import { ReservationService } from './reservationService';

const NOW = new Date('2026-12-14T12:05:00Z');

function setup() {
  const repos = createMockRepositories();
  const { db } = createFakeDb();
  const { tx, runInTransaction } = createFakeTransactionRunner();
  const logger = { warn: jest.fn() };
  const service = new ReservationService({
    db,
    runInTransaction,
    ...repos,
    holdDurationSeconds: 600,
    newId: () => ORDER_ID,
    now: () => NOW,
    logger,
  });
  return { service, db, tx, runInTransaction, logger, ...repos };
}

const validInput = {
  eventId: EVENT_ID,
  tierId: TIER_ID,
  quantity: 2,
  customerName: 'Ada Lovelace',
  customerEmail: 'ada@example.com',
};

describe('ReservationService.createReservation', () => {
  it('locks the tier, checks availability and stores a hold inside one transaction', async () => {
    const { service, tx, runInTransaction, events, tiers, reservations } = setup();
    events.findById.mockResolvedValue(makeEvent());
    tiers.lockForEvent.mockResolvedValue(makeTier());
    tiers.getUsage.mockResolvedValue(makeTierUsage({ capacity: 50, confirmedQuantity: 10, heldQuantity: 5 }));
    reservations.create.mockResolvedValue(RESERVATION_ID);
    reservations.findById.mockResolvedValue(makeReservation());

    const result = await service.createReservation(validInput);

    expect(runInTransaction).toHaveBeenCalledTimes(1);
    expect(tiers.lockForEvent).toHaveBeenCalledWith(tx, EVENT_ID, TIER_ID);
    expect(tiers.getUsage).toHaveBeenCalledWith(tx, TIER_ID);
    expect(reservations.create).toHaveBeenCalledWith(tx, {
      tierId: TIER_ID,
      quantity: 2,
      unitPriceCents: 15000,
      customerName: 'Ada Lovelace',
      customerEmail: 'ada@example.com',
      holdDurationSeconds: 600,
    });
    expect(result).toMatchObject({
      id: RESERVATION_ID,
      status: 'held',
      quantity: 2,
      unitPriceCents: 15000,
      totalPriceCents: 30000,
      tier: { id: TIER_ID, name: 'VIP' },
      customer: { name: 'Ada Lovelace', email: 'ada@example.com' },
      expiresAt: '2026-12-14T12:10:00.000Z',
    });
  });

  it('checks availability only after the tier lock is taken', async () => {
    const { service, events, tiers, reservations } = setup();
    const calls: string[] = [];
    events.findById.mockResolvedValue(makeEvent());
    tiers.lockForEvent.mockImplementation(async () => {
      calls.push('lock');
      return makeTier();
    });
    tiers.getUsage.mockImplementation(async () => {
      calls.push('usage');
      return makeTierUsage();
    });
    reservations.create.mockImplementation(async () => {
      calls.push('insert');
      return RESERVATION_ID;
    });
    reservations.findById.mockResolvedValue(makeReservation());

    await service.createReservation(validInput);

    expect(calls).toEqual(['lock', 'usage', 'insert']);
  });

  it('allows taking exactly the remaining tickets', async () => {
    const { service, events, tiers, reservations } = setup();
    events.findById.mockResolvedValue(makeEvent());
    tiers.lockForEvent.mockResolvedValue(makeTier());
    tiers.getUsage.mockResolvedValue(makeTierUsage({ capacity: 10, confirmedQuantity: 6, heldQuantity: 2 }));
    reservations.create.mockResolvedValue(RESERVATION_ID);
    reservations.findById.mockResolvedValue(makeReservation());

    await expect(service.createReservation({ ...validInput, quantity: 2 })).resolves.toBeDefined();
  });

  it('rejects with 409 and reports availability when asking for more than is left', async () => {
    const { service, events, tiers, reservations } = setup();
    events.findById.mockResolvedValue(makeEvent());
    tiers.lockForEvent.mockResolvedValue(makeTier());
    // 50 - 40 confirmed - 7 still held = 3 left
    tiers.getUsage.mockResolvedValue(makeTierUsage({ capacity: 50, confirmedQuantity: 40, heldQuantity: 7 }));

    const error = await service.createReservation({ ...validInput, quantity: 4 }).catch((e) => e);

    expect(error).toBeInstanceOf(ConflictError);
    expect(error).toMatchObject({
      status: 409,
      code: 'INSUFFICIENT_AVAILABILITY',
      details: { available: 3, requested: 4 },
    });
    expect(reservations.create).not.toHaveBeenCalled();
  });

  it('returns 404 with a field message when the event does not exist', async () => {
    const { service, events, tiers } = setup();
    events.findById.mockResolvedValue(null);

    const error = await service.createReservation(validInput).catch((e) => e);

    expect(error).toBeInstanceOf(NotFoundError);
    expect(error.details).toEqual({ fields: { eventId: 'Event does not exist' } });
    expect(tiers.lockForEvent).not.toHaveBeenCalled();
  });

  it('returns 404 when the tier does not belong to the event', async () => {
    const { service, events, tiers, reservations } = setup();
    events.findById.mockResolvedValue(makeEvent());
    tiers.lockForEvent.mockResolvedValue(null);

    const error = await service.createReservation(validInput).catch((e) => e);

    expect(error).toBeInstanceOf(NotFoundError);
    expect(error.details.fields).toHaveProperty('tierId');
    expect(reservations.create).not.toHaveBeenCalled();
  });
});

describe('ReservationService.confirmReservation', () => {
  it('writes a pending order, confirms the hold in Postgres, then marks the order confirmed', async () => {
    const { service, tx, reservations, orders } = setup();
    const calls: string[] = [];
    reservations.findByIdForUpdate.mockResolvedValue(makeReservation());
    orders.upsertPending.mockImplementation(async (order) => {
      calls.push('mongo:pending');
      return order;
    });
    reservations.markConfirmed.mockImplementation(async () => {
      calls.push('pg:confirmed');
    });
    orders.markConfirmed.mockImplementation(async () => {
      calls.push('mongo:confirmed');
    });

    const order = await service.confirmReservation(RESERVATION_ID);

    expect(calls).toEqual(['mongo:pending', 'pg:confirmed', 'mongo:confirmed']);
    expect(reservations.findByIdForUpdate).toHaveBeenCalledWith(tx, RESERVATION_ID);
    expect(orders.upsertPending).toHaveBeenCalledWith(
      expect.objectContaining({
        _id: ORDER_ID,
        reservationId: RESERVATION_ID,
        status: 'pending',
        quantity: 2,
        unitPriceCents: 15000,
        totalPriceCents: 30000,
        customer: { name: 'Ada Lovelace', email: 'ada@example.com' },
      }),
    );
    expect(reservations.markConfirmed).toHaveBeenCalledWith(tx, RESERVATION_ID, ORDER_ID);
    expect(order).toMatchObject({
      id: ORDER_ID,
      reservationId: RESERVATION_ID,
      status: 'confirmed',
      totalPriceCents: 30000,
      confirmedAt: NOW.toISOString(),
    });
  });

  it('reuses the order id of a pending order left behind by an earlier failed attempt', async () => {
    const { service, reservations, orders } = setup();
    reservations.findByIdForUpdate.mockResolvedValue(makeReservation());
    orders.upsertPending.mockResolvedValue(makeOrder({ _id: 'earlier-order-id' }));

    const order = await service.confirmReservation(RESERVATION_ID);

    expect(reservations.markConfirmed).toHaveBeenCalledWith(expect.anything(), RESERVATION_ID, 'earlier-order-id');
    expect(order.id).toBe('earlier-order-id');
  });

  it('still reports success when only the final Mongo status update fails', async () => {
    const { service, reservations, orders, logger } = setup();
    reservations.findByIdForUpdate.mockResolvedValue(makeReservation());
    orders.upsertPending.mockImplementation(async (order) => order);
    orders.markConfirmed.mockRejectedValue(new Error('mongo hiccup'));

    const order = await service.confirmReservation(RESERVATION_ID);

    expect(order.status).toBe('confirmed');
    expect(logger.warn).toHaveBeenCalled();
  });

  it('propagates a Postgres failure so the transaction rolls back and the hold stays intact', async () => {
    const { service, reservations, orders } = setup();
    reservations.findByIdForUpdate.mockResolvedValue(makeReservation());
    orders.upsertPending.mockImplementation(async (order) => order);
    reservations.markConfirmed.mockRejectedValue(new Error('connection lost'));

    await expect(service.confirmReservation(RESERVATION_ID)).rejects.toThrow('connection lost');
    expect(orders.markConfirmed).not.toHaveBeenCalled();
  });

  it('returns 410 for an expired hold', async () => {
    const { service, reservations, orders } = setup();
    reservations.findByIdForUpdate.mockResolvedValue(makeReservation({ status: 'expired' }));

    const error = await service.confirmReservation(RESERVATION_ID).catch((e) => e);

    expect(error).toBeInstanceOf(GoneError);
    expect(error).toMatchObject({ status: 410, code: 'RESERVATION_EXPIRED' });
    expect(orders.upsertPending).not.toHaveBeenCalled();
  });

  it('returns 409 when the reservation is already confirmed', async () => {
    const { service, reservations, orders } = setup();
    reservations.findByIdForUpdate.mockResolvedValue(makeReservation({ status: 'confirmed', orderId: ORDER_ID }));

    const error = await service.confirmReservation(RESERVATION_ID).catch((e) => e);

    expect(error).toMatchObject({ status: 409, code: 'RESERVATION_ALREADY_CONFIRMED', details: { orderId: ORDER_ID } });
    expect(orders.upsertPending).not.toHaveBeenCalled();
  });

  it('returns 409 when the reservation was cancelled', async () => {
    const { service, reservations } = setup();
    reservations.findByIdForUpdate.mockResolvedValue(makeReservation({ status: 'cancelled' }));

    await expect(service.confirmReservation(RESERVATION_ID)).rejects.toMatchObject({
      status: 409,
      code: 'RESERVATION_CANCELLED',
    });
  });

  it('returns 404 for an unknown reservation', async () => {
    const { service, reservations } = setup();
    reservations.findByIdForUpdate.mockResolvedValue(null);

    await expect(service.confirmReservation(RESERVATION_ID)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('returns 404 for a malformed id without touching the database', async () => {
    const { service, runInTransaction } = setup();

    await expect(service.confirmReservation('not-a-uuid')).rejects.toBeInstanceOf(NotFoundError);
    expect(runInTransaction).not.toHaveBeenCalled();
  });
});

describe('ReservationService.cancelReservation', () => {
  it('cancels an active hold and returns the updated reservation', async () => {
    const { service, tx, reservations } = setup();
    reservations.findByIdForUpdate.mockResolvedValue(makeReservation());
    reservations.findById.mockResolvedValue(makeReservation({ status: 'cancelled' }));

    const result = await service.cancelReservation(RESERVATION_ID);

    expect(reservations.markCancelled).toHaveBeenCalledWith(tx, RESERVATION_ID);
    expect(result.status).toBe('cancelled');
  });

  it.each([
    ['confirmed', 'RESERVATION_ALREADY_CONFIRMED'],
    ['expired', 'RESERVATION_EXPIRED'],
    ['cancelled', 'RESERVATION_ALREADY_CANCELLED'],
  ] as const)('returns 409 when the reservation is %s', async (status, code) => {
    const { service, reservations } = setup();
    reservations.findByIdForUpdate.mockResolvedValue(
      makeReservation({ status, orderId: status === 'confirmed' ? ORDER_ID : null }),
    );

    await expect(service.cancelReservation(RESERVATION_ID)).rejects.toMatchObject({ status: 409, code });
    expect(reservations.markCancelled).not.toHaveBeenCalled();
  });

  it('returns 404 for an unknown reservation', async () => {
    const { service, reservations } = setup();
    reservations.findByIdForUpdate.mockResolvedValue(null);

    await expect(service.cancelReservation(RESERVATION_ID)).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('ReservationService.getReservation', () => {
  it('returns a held reservation without an order', async () => {
    const { service, db, reservations, orders } = setup();
    reservations.findById.mockResolvedValue(makeReservation());

    const result = await service.getReservation(RESERVATION_ID);

    expect(reservations.findById).toHaveBeenCalledWith(db, RESERVATION_ID);
    expect(result).toMatchObject({ id: RESERVATION_ID, status: 'held', order: null });
    expect(orders.findByReservationId).not.toHaveBeenCalled();
  });

  it('includes the order for a confirmed reservation', async () => {
    const { service, reservations, orders } = setup();
    reservations.findById.mockResolvedValue(makeReservation({ status: 'confirmed', orderId: ORDER_ID }));
    orders.findByReservationId.mockResolvedValue(makeOrder({ status: 'confirmed', confirmedAt: NOW }));

    const result = await service.getReservation(RESERVATION_ID);

    expect(result.order).toMatchObject({ id: ORDER_ID, status: 'confirmed' });
    expect(orders.markConfirmed).not.toHaveBeenCalled();
  });

  it('finishes a confirmation whose Mongo update was lost', async () => {
    const { service, reservations, orders } = setup();
    reservations.findById.mockResolvedValue(makeReservation({ status: 'confirmed', orderId: ORDER_ID }));
    orders.findByReservationId.mockResolvedValue(makeOrder({ status: 'pending' }));

    const result = await service.getReservation(RESERVATION_ID);

    expect(orders.markConfirmed).toHaveBeenCalledWith(ORDER_ID, NOW);
    expect(result.order?.status).toBe('confirmed');
  });

  it('returns 404 for unknown or malformed ids', async () => {
    const { service, reservations } = setup();
    reservations.findById.mockResolvedValue(null);

    await expect(service.getReservation(RESERVATION_ID)).rejects.toBeInstanceOf(NotFoundError);
    await expect(service.getReservation('nope')).rejects.toBeInstanceOf(NotFoundError);
  });
});
