import type { Collection, Db } from 'mongodb';

import { ORDER_ID, RESERVATION_ID, makeOrder } from '../testing/fixtures';
import { ORDERS_COLLECTION, OrderRepository, type OrderDocument } from './orderRepository';

function setup() {
  const toArray = jest.fn();
  const collection = {
    createIndexes: jest.fn(),
    findOneAndUpdate: jest.fn(),
    updateOne: jest.fn(),
    findOne: jest.fn(),
    find: jest.fn(() => ({ toArray })),
    deleteOne: jest.fn(),
  };
  const repo = new OrderRepository(collection as unknown as Collection<OrderDocument>);
  return { repo, collection, toArray };
}

describe('OrderRepository', () => {
  it('fromDb binds to the orders collection', () => {
    const collection = jest.fn();
    OrderRepository.fromDb({ collection } as unknown as Db);
    expect(collection).toHaveBeenCalledWith(ORDERS_COLLECTION);
  });

  it('creates a unique index on reservationId', async () => {
    const { repo, collection } = setup();

    await repo.ensureIndexes();

    expect(collection.createIndexes).toHaveBeenCalledWith(
      expect.arrayContaining([expect.objectContaining({ key: { reservationId: 1 }, unique: true })]),
    );
  });

  describe('upsertPending', () => {
    it('inserts only if no order exists for the reservation yet', async () => {
      const { repo, collection } = setup();
      const order = makeOrder();
      collection.findOneAndUpdate.mockResolvedValue(order);

      await expect(repo.upsertPending(order)).resolves.toEqual(order);

      const [filter, update, options] = collection.findOneAndUpdate.mock.calls[0];
      expect(filter).toEqual({ reservationId: RESERVATION_ID });
      expect(update.$setOnInsert).toMatchObject({ _id: ORDER_ID, status: 'pending' });
      expect(update.$setOnInsert).not.toHaveProperty('reservationId');
      expect(options).toEqual({ upsert: true, returnDocument: 'after' });
    });

    it('throws if the driver returns nothing', async () => {
      const { repo, collection } = setup();
      collection.findOneAndUpdate.mockResolvedValue(null);
      await expect(repo.upsertPending(makeOrder())).rejects.toThrow(/returned nothing/);
    });
  });

  it('markConfirmed only touches pending orders', async () => {
    const { repo, collection } = setup();
    const confirmedAt = new Date();

    await repo.markConfirmed(ORDER_ID, confirmedAt);

    expect(collection.updateOne).toHaveBeenCalledWith(
      { _id: ORDER_ID, status: 'pending' },
      { $set: { status: 'confirmed', confirmedAt } },
    );
  });

  it('findByReservationId looks up by reservation', async () => {
    const { repo, collection } = setup();
    collection.findOne.mockResolvedValue(makeOrder());

    await expect(repo.findByReservationId(RESERVATION_ID)).resolves.toEqual(makeOrder());
    expect(collection.findOne).toHaveBeenCalledWith({ reservationId: RESERVATION_ID });
  });

  it('findPendingCreatedBefore filters by status and age', async () => {
    const { repo, collection, toArray } = setup();
    const cutoff = new Date('2026-12-14T12:00:00Z');
    toArray.mockResolvedValue([makeOrder()]);

    await expect(repo.findPendingCreatedBefore(cutoff)).resolves.toHaveLength(1);
    expect(collection.find).toHaveBeenCalledWith({ status: 'pending', createdAt: { $lt: cutoff } });
  });

  it('deletePending never deletes confirmed orders', async () => {
    const { repo, collection } = setup();
    collection.deleteOne.mockResolvedValue({ deletedCount: 1 });

    await expect(repo.deletePending(ORDER_ID)).resolves.toBe(true);
    expect(collection.deleteOne).toHaveBeenCalledWith({ _id: ORDER_ID, status: 'pending' });

    collection.deleteOne.mockResolvedValue({ deletedCount: 0 });
    await expect(repo.deletePending(ORDER_ID)).resolves.toBe(false);
  });
});
