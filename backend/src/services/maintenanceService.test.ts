import {
  ORDER_ID,
  RESERVATION_ID,
  createFakeDb,
  createFakeTransactionRunner,
  createMockRepositories,
  makeOrder,
  makeReservation,
} from '../testing/fixtures';
import { MaintenanceService } from './maintenanceService';

const NOW = new Date('2026-12-14T12:30:00Z');

function setup() {
  const { reservations, orders } = createMockRepositories();
  const { db } = createFakeDb();
  const { tx, runInTransaction } = createFakeTransactionRunner();
  const logger = { info: jest.fn(), error: jest.fn() };
  const service = new MaintenanceService({
    db,
    runInTransaction,
    reservations,
    orders,
    pendingOrderGraceMs: 60_000,
    now: () => NOW,
    logger,
  });
  return { service, db, tx, reservations, orders, logger };
}

describe('MaintenanceService', () => {
  it('expires lapsed holds', async () => {
    const { service, db, reservations } = setup();
    reservations.expireLapsedHolds.mockResolvedValue(3);

    await expect(service.expireLapsedHolds()).resolves.toBe(3);
    expect(reservations.expireLapsedHolds).toHaveBeenCalledWith(db);
  });

  it('only looks at pending orders older than the grace period', async () => {
    const { service, orders } = setup();
    orders.findPendingCreatedBefore.mockResolvedValue([]);

    await service.reconcilePendingOrders();

    expect(orders.findPendingCreatedBefore).toHaveBeenCalledWith(new Date('2026-12-14T12:29:00Z'));
  });

  it('confirms a pending order whose reservation committed in Postgres', async () => {
    const { service, tx, reservations, orders } = setup();
    orders.findPendingCreatedBefore.mockResolvedValue([makeOrder()]);
    reservations.findByIdForUpdate.mockResolvedValue(makeReservation({ status: 'confirmed', orderId: ORDER_ID }));

    const result = await service.reconcilePendingOrders();

    expect(reservations.findByIdForUpdate).toHaveBeenCalledWith(tx, RESERVATION_ID);
    expect(orders.markConfirmed).toHaveBeenCalledWith(ORDER_ID, NOW);
    expect(orders.deletePending).not.toHaveBeenCalled();
    expect(result).toEqual({ confirmed: 1, removed: 0 });
  });

  it.each([
    ['still held (the Postgres commit never happened)', makeReservation({ status: 'held' })],
    ['expired', makeReservation({ status: 'expired' })],
    ['missing', null],
  ])('removes a pending order whose reservation is %s', async (_label, reservation) => {
    const { service, reservations, orders } = setup();
    orders.findPendingCreatedBefore.mockResolvedValue([makeOrder()]);
    reservations.findByIdForUpdate.mockResolvedValue(reservation);
    orders.deletePending.mockResolvedValue(true);

    const result = await service.reconcilePendingOrders();

    expect(orders.deletePending).toHaveBeenCalledWith(ORDER_ID);
    expect(orders.markConfirmed).not.toHaveBeenCalled();
    expect(result).toEqual({ confirmed: 0, removed: 1 });
  });

  it('runOnce reports what it did', async () => {
    const { service, reservations, orders } = setup();
    reservations.expireLapsedHolds.mockResolvedValue(2);
    orders.findPendingCreatedBefore.mockResolvedValue([]);

    await expect(service.runOnce()).resolves.toEqual({ expiredHolds: 2, ordersConfirmed: 0, ordersRemoved: 0 });
  });

  describe('start', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('runs on every interval until stopped', async () => {
      const { service, reservations, orders } = setup();
      reservations.expireLapsedHolds.mockResolvedValue(0);
      orders.findPendingCreatedBefore.mockResolvedValue([]);

      const stop = service.start(1_000);
      await jest.advanceTimersByTimeAsync(3_000);
      expect(reservations.expireLapsedHolds).toHaveBeenCalledTimes(3);

      stop();
      await jest.advanceTimersByTimeAsync(3_000);
      expect(reservations.expireLapsedHolds).toHaveBeenCalledTimes(3);
    });

    it('logs failures instead of crashing the process', async () => {
      const { service, reservations, logger } = setup();
      reservations.expireLapsedHolds.mockRejectedValue(new Error('db down'));

      const stop = service.start(1_000);
      await jest.advanceTimersByTimeAsync(1_000);
      stop();

      expect(logger.error).toHaveBeenCalledWith('Maintenance run failed', expect.any(Error));
    });

    it('logs a summary when a run changed something', async () => {
      const { service, reservations, orders, logger } = setup();
      reservations.expireLapsedHolds.mockResolvedValue(4);
      orders.findPendingCreatedBefore.mockResolvedValue([]);

      const stop = service.start(1_000);
      await jest.advanceTimersByTimeAsync(1_000);
      stop();

      expect(logger.info).toHaveBeenCalledWith('Maintenance run', {
        expiredHolds: 4,
        ordersConfirmed: 0,
        ordersRemoved: 0,
      });
    });
  });
});
