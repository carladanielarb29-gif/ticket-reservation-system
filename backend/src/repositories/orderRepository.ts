import type { Collection, Db } from 'mongodb';

/**
 * `pending` means the order document was written but the Postgres side of the
 * confirmation hasn't been confirmed yet. Only `confirmed` orders are real
 * purchases. See MaintenanceService for how stragglers get resolved.
 */
export type OrderStatus = 'pending' | 'confirmed';

export interface OrderDocument {
  _id: string;
  reservationId: string;
  status: OrderStatus;
  event: { id: string; name: string; startsAt: Date; location: string };
  tier: { id: string; name: string };
  quantity: number;
  unitPriceCents: number;
  totalPriceCents: number;
  currency: string;
  customer: { name: string; email: string };
  createdAt: Date;
  confirmedAt: Date | null;
}

export const ORDERS_COLLECTION = 'orders';

export class OrderRepository {
  constructor(private readonly collection: Collection<OrderDocument>) {}

  static fromDb(db: Db): OrderRepository {
    return new OrderRepository(db.collection<OrderDocument>(ORDERS_COLLECTION));
  }

  async ensureIndexes(): Promise<void> {
    await this.collection.createIndexes([
      // One order per reservation, enforced by the database rather than by hope.
      { key: { reservationId: 1 }, name: 'reservationId_unique', unique: true },
      { key: { status: 1, createdAt: 1 }, name: 'status_createdAt' },
    ]);
  }

  /**
   * Writes a pending order for the reservation, or returns the one that is
   * already there. A retried confirmation (e.g. after Postgres failed to
   * commit) therefore reuses the same order id instead of hitting the unique
   * index.
   */
  async upsertPending(order: OrderDocument): Promise<OrderDocument> {
    const { reservationId, ...fields } = order;
    const stored = await this.collection.findOneAndUpdate(
      { reservationId },
      { $setOnInsert: fields },
      { upsert: true, returnDocument: 'after' },
    );
    if (!stored) {
      throw new Error(`Upserting the order for reservation ${reservationId} returned nothing`);
    }
    return stored;
  }

  async markConfirmed(orderId: string, confirmedAt: Date): Promise<void> {
    await this.collection.updateOne(
      { _id: orderId, status: 'pending' },
      { $set: { status: 'confirmed', confirmedAt } },
    );
  }

  async findByReservationId(reservationId: string): Promise<OrderDocument | null> {
    return this.collection.findOne({ reservationId });
  }

  async findPendingCreatedBefore(cutoff: Date): Promise<OrderDocument[]> {
    return this.collection.find({ status: 'pending', createdAt: { $lt: cutoff } }).toArray();
  }

  /** Only ever deletes pending orders; a confirmed order is a permanent record. */
  async deletePending(orderId: string): Promise<boolean> {
    const { deletedCount } = await this.collection.deleteOne({ _id: orderId, status: 'pending' });
    return deletedCount === 1;
  }
}
