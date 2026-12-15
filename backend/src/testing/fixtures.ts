/**
 * Test-only builders and fakes shared by the unit tests. Not shipped in the build.
 */
import type { Queryable, TransactionRunner } from '../db/postgres';
import type { EventRepository, EventRecord } from '../repositories/eventRepository';
import type { OrderDocument, OrderRepository } from '../repositories/orderRepository';
import type { ReservationRecord, ReservationRepository } from '../repositories/reservationRepository';
import type { TierRecord, TierRepository, TierUsage } from '../repositories/tierRepository';

export const EVENT_ID = '3f1c2a9e-8b7d-4e21-9c55-1a2b3c4d5e01';
export const TIER_ID = '0d6e1f2a-3b4c-4d5e-8f6a-7b8c9d0e1a11';
export const RESERVATION_ID = '9b2f4c1d-7e3a-4b5c-8d6e-0f1a2b3c4d5e';
export const ORDER_ID = 'c4d5e6f7-1a2b-4c3d-9e8f-7a6b5c4d3e2f';

export function makeEvent(overrides: Partial<EventRecord> = {}): EventRecord {
  return {
    id: EVENT_ID,
    name: 'Summer Music Festival',
    startsAt: new Date('2026-10-10T18:00:00Z'),
    location: 'Central Park Amphitheater',
    description: 'Annual outdoor music festival.',
    ...overrides,
  };
}

export function makeTier(overrides: Partial<TierRecord> = {}): TierRecord {
  return { id: TIER_ID, eventId: EVENT_ID, name: 'VIP', priceCents: 15000, capacity: 50, ...overrides };
}

export function makeTierUsage(overrides: Partial<TierUsage> = {}): TierUsage {
  return { ...makeTier(), confirmedQuantity: 0, heldQuantity: 0, ...overrides };
}

export function makeReservation(overrides: Partial<ReservationRecord> = {}): ReservationRecord {
  return {
    id: RESERVATION_ID,
    tierId: TIER_ID,
    tierName: 'VIP',
    eventId: EVENT_ID,
    eventName: 'Summer Music Festival',
    eventStartsAt: new Date('2026-10-10T18:00:00Z'),
    eventLocation: 'Central Park Amphitheater',
    quantity: 2,
    unitPriceCents: 15000,
    customerName: 'Ada Lovelace',
    customerEmail: 'ada@example.com',
    status: 'held',
    expiresAt: new Date('2026-12-14T12:10:00Z'),
    orderId: null,
    createdAt: new Date('2026-12-14T12:00:00Z'),
    ...overrides,
  };
}

export function makeOrder(overrides: Partial<OrderDocument> = {}): OrderDocument {
  return {
    _id: ORDER_ID,
    reservationId: RESERVATION_ID,
    status: 'pending',
    event: {
      id: EVENT_ID,
      name: 'Summer Music Festival',
      startsAt: new Date('2026-10-10T18:00:00Z'),
      location: 'Central Park Amphitheater',
    },
    tier: { id: TIER_ID, name: 'VIP' },
    quantity: 2,
    unitPriceCents: 15000,
    totalPriceCents: 30000,
    currency: 'USD',
    customer: { name: 'Ada Lovelace', email: 'ada@example.com' },
    createdAt: new Date('2026-12-14T12:05:00Z'),
    confirmedAt: null,
    ...overrides,
  };
}

/** A Queryable whose `query` is a jest mock, for asserting on the SQL a repository sends. */
export function createFakeDb(rows: unknown[] = [], rowCount = rows.length) {
  const query = jest.fn().mockResolvedValue({ rows, rowCount });
  return { db: { query } as unknown as Queryable, query };
}

/** Runs the work immediately against a sentinel "transaction" so tests can check it was passed through. */
export function createFakeTransactionRunner() {
  const tx = { query: jest.fn() } as unknown as Queryable;
  const runInTransaction = jest.fn(<T>(work: (t: Queryable) => Promise<T>) =>
    work(tx),
  ) as unknown as TransactionRunner & jest.Mock;
  return { tx, runInTransaction };
}

export function createMockRepositories() {
  const events = { findAll: jest.fn(), findById: jest.fn() } as unknown as jest.Mocked<EventRepository>;
  const tiers = {
    findUsageByEventIds: jest.fn(),
    getUsage: jest.fn(),
    lockForEvent: jest.fn(),
  } as unknown as jest.Mocked<TierRepository>;
  const reservations = {
    create: jest.fn(),
    findById: jest.fn(),
    findByIdForUpdate: jest.fn(),
    markConfirmed: jest.fn(),
    markCancelled: jest.fn(),
    expireLapsedHolds: jest.fn(),
  } as unknown as jest.Mocked<ReservationRepository>;
  const orders = {
    ensureIndexes: jest.fn(),
    upsertPending: jest.fn(),
    markConfirmed: jest.fn(),
    findByReservationId: jest.fn(),
    findPendingCreatedBefore: jest.fn(),
    deletePending: jest.fn(),
  } as unknown as jest.Mocked<OrderRepository>;

  return { events, tiers, reservations, orders };
}
