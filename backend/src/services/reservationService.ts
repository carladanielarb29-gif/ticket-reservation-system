import { randomUUID } from 'node:crypto';

import type { Queryable, TransactionRunner } from '../db/postgres';
import { ConflictError, GoneError, NotFoundError } from '../errors/AppError';
import type { EventRepository } from '../repositories/eventRepository';
import type { OrderDocument, OrderRepository } from '../repositories/orderRepository';
import type { ReservationRecord, ReservationRepository } from '../repositories/reservationRepository';
import type { TierRepository } from '../repositories/tierRepository';
import { calculateAvailable } from '../utils/availability';
import { isUuid } from '../utils/uuid';
import {
  CURRENCY,
  toOrderView,
  toReservationView,
  type OrderView,
  type ReservationView,
} from '../views/mappers';

export interface CreateReservationInput {
  eventId: string;
  tierId: string;
  quantity: number;
  customerName: string;
  customerEmail: string;
}

export interface ReservationDetails extends ReservationView {
  order: OrderView | null;
}

export interface ReservationServiceDeps {
  db: Queryable;
  runInTransaction: TransactionRunner;
  events: EventRepository;
  tiers: TierRepository;
  reservations: ReservationRepository;
  orders: OrderRepository;
  holdDurationSeconds: number;
  newId?: () => string;
  now?: () => Date;
  logger?: Pick<Console, 'warn'>;
}

export class ReservationService {
  private readonly newId: () => string;
  private readonly now: () => Date;
  private readonly logger: Pick<Console, 'warn'>;

  constructor(private readonly deps: ReservationServiceDeps) {
    this.newId = deps.newId ?? randomUUID;
    this.now = deps.now ?? (() => new Date());
    this.logger = deps.logger ?? console;
  }

  /**
   * Places a hold. The tier row is locked before availability is read, so
   * the check and the insert are atomic with respect to every other request
   * for the same tier - that's the whole oversell guarantee.
   */
  async createReservation(input: CreateReservationInput): Promise<ReservationView> {
    const { events, tiers, reservations, holdDurationSeconds } = this.deps;

    const reservation = await this.deps.runInTransaction(async (tx) => {
      const event = await events.findById(tx, input.eventId);
      if (!event) {
        throw new NotFoundError('Event not found', { fields: { eventId: 'Event does not exist' } });
      }

      const tier = await tiers.lockForEvent(tx, input.eventId, input.tierId);
      if (!tier) {
        throw new NotFoundError('Ticket tier not found for this event', {
          fields: { tierId: 'Tier does not exist or does not belong to this event' },
        });
      }

      const usage = await tiers.getUsage(tx, tier.id);
      const available = usage ? calculateAvailable(usage) : 0;
      if (input.quantity > available) {
        throw new ConflictError(
          'INSUFFICIENT_AVAILABILITY',
          `Only ${available} ticket(s) left in "${tier.name}", but ${input.quantity} were requested`,
          { available, requested: input.quantity },
        );
      }

      const id = await reservations.create(tx, {
        tierId: tier.id,
        quantity: input.quantity,
        // Price is snapshotted on the hold so a later price change can't alter what the customer was quoted.
        unitPriceCents: tier.priceCents,
        customerName: input.customerName,
        customerEmail: input.customerEmail,
        holdDurationSeconds,
      });

      return this.mustExist(await reservations.findById(tx, id), id);
    });

    return toReservationView(reservation);
  }

  async getReservation(id: string): Promise<ReservationDetails> {
    const reservation = await this.findOrThrow(id);
    const order = reservation.status === 'confirmed' ? await this.loadOrder(reservation) : null;
    return { ...toReservationView(reservation), order };
  }

  /**
   * Turns a hold into an order. This spans two databases, so the order is:
   *
   *   1. lock the reservation row in Postgres and check it's still an active hold
   *   2. write the order to Mongo as `pending` (idempotent per reservation)
   *   3. mark the reservation `confirmed` with the order id, then COMMIT
   *   4. flip the Mongo order to `confirmed`
   *
   * Postgres is the source of truth for "was this sold". If step 2 or 3 fails
   * the transaction rolls back and the hold is untouched (the client can just
   * retry). If step 4 fails the sale already happened; the order is reported
   * as confirmed and the maintenance job fixes the Mongo status later.
   */
  async confirmReservation(id: string): Promise<OrderView> {
    const { reservations, orders } = this.deps;
    if (!isUuid(id)) throw new NotFoundError('Reservation not found');

    const pendingOrder = await this.deps.runInTransaction(async (tx) => {
      const reservation = await reservations.findByIdForUpdate(tx, id);
      if (!reservation) throw new NotFoundError('Reservation not found');

      this.assertConfirmable(reservation);

      const order = await orders.upsertPending(this.buildOrder(reservation));
      await reservations.markConfirmed(tx, reservation.id, order._id);
      return order;
    });

    const confirmedAt = this.now();
    try {
      await orders.markConfirmed(pendingOrder._id, confirmedAt);
    } catch (err) {
      this.logger.warn(
        `Order ${pendingOrder._id} is committed in Postgres but still pending in Mongo; the maintenance job will finish it`,
        err,
      );
    }

    return toOrderView({ ...pendingOrder, status: 'confirmed', confirmedAt });
  }

  async cancelReservation(id: string): Promise<ReservationView> {
    const { reservations } = this.deps;
    if (!isUuid(id)) throw new NotFoundError('Reservation not found');

    const cancelled = await this.deps.runInTransaction(async (tx) => {
      const reservation = await reservations.findByIdForUpdate(tx, id);
      if (!reservation) throw new NotFoundError('Reservation not found');

      switch (reservation.status) {
        case 'confirmed':
          throw new ConflictError('RESERVATION_ALREADY_CONFIRMED', 'A confirmed reservation cannot be cancelled', {
            orderId: reservation.orderId,
          });
        case 'expired':
          throw new ConflictError('RESERVATION_EXPIRED', 'This reservation has already expired', {
            expiresAt: reservation.expiresAt.toISOString(),
          });
        case 'cancelled':
          throw new ConflictError('RESERVATION_ALREADY_CANCELLED', 'This reservation was already cancelled');
        case 'held':
          break;
      }

      await reservations.markCancelled(tx, reservation.id);
      return this.mustExist(await reservations.findById(tx, reservation.id), reservation.id);
    });

    return toReservationView(cancelled);
  }

  private assertConfirmable(reservation: ReservationRecord): void {
    switch (reservation.status) {
      case 'confirmed':
        throw new ConflictError('RESERVATION_ALREADY_CONFIRMED', 'This reservation has already been confirmed', {
          orderId: reservation.orderId,
        });
      case 'expired':
        throw new GoneError('RESERVATION_EXPIRED', 'This reservation expired before it was confirmed', {
          expiresAt: reservation.expiresAt.toISOString(),
        });
      case 'cancelled':
        throw new ConflictError('RESERVATION_CANCELLED', 'A cancelled reservation cannot be confirmed');
      case 'held':
        return;
    }
  }

  private buildOrder(reservation: ReservationRecord): OrderDocument {
    return {
      _id: this.newId(),
      reservationId: reservation.id,
      status: 'pending',
      event: {
        id: reservation.eventId,
        name: reservation.eventName,
        startsAt: reservation.eventStartsAt,
        location: reservation.eventLocation,
      },
      tier: { id: reservation.tierId, name: reservation.tierName },
      quantity: reservation.quantity,
      unitPriceCents: reservation.unitPriceCents,
      totalPriceCents: reservation.unitPriceCents * reservation.quantity,
      currency: CURRENCY,
      customer: { name: reservation.customerName, email: reservation.customerEmail },
      createdAt: this.now(),
      confirmedAt: null,
    };
  }

  /**
   * Loads the order for a confirmed reservation. If the Mongo document is
   * still `pending` (step 4 of the confirm flow failed), Postgres already
   * says it's sold, so we finish the job here instead of showing stale data.
   */
  private async loadOrder(reservation: ReservationRecord): Promise<OrderView | null> {
    const order = await this.deps.orders.findByReservationId(reservation.id);
    if (!order) {
      this.logger.warn(`Reservation ${reservation.id} is confirmed but has no order document`);
      return null;
    }

    if (order.status === 'pending' && order._id === reservation.orderId) {
      const confirmedAt = this.now();
      await this.deps.orders.markConfirmed(order._id, confirmedAt);
      return toOrderView({ ...order, status: 'confirmed', confirmedAt });
    }

    return toOrderView(order);
  }

  private async findOrThrow(id: string): Promise<ReservationRecord> {
    if (!isUuid(id)) throw new NotFoundError('Reservation not found');
    const reservation = await this.deps.reservations.findById(this.deps.db, id);
    if (!reservation) throw new NotFoundError('Reservation not found');
    return reservation;
  }

  private mustExist(reservation: ReservationRecord | null, id: string): ReservationRecord {
    // We just wrote/locked it inside the same transaction, so this would mean something is very wrong.
    if (!reservation) throw new Error(`Reservation ${id} vanished mid-transaction`);
    return reservation;
  }
}
