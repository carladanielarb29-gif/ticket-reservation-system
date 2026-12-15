import type { Order, ReservationDetails, TicketEvent } from '../api/types';

export const festival: TicketEvent = {
  id: '3f1c2a9e-8b7d-4e21-9c55-1a2b3c4d5e01',
  name: 'Summer Music Festival',
  startsAt: '2026-10-10T18:00:00.000Z',
  location: 'Central Park Amphitheater',
  description: 'Annual outdoor music festival featuring top artists across multiple stages.',
  totalAvailable: 643,
  tiers: [
    { id: 'tier-vip', name: 'VIP', priceCents: 15000, capacity: 50, available: 43 },
    { id: 'tier-ga', name: 'General Admission', priceCents: 4500, capacity: 500, available: 500 },
    { id: 'tier-early', name: 'Early Bird', priceCents: 3000, capacity: 100, available: 0 },
  ],
};

export const comedyNight: TicketEvent = {
  id: 'b9d03e47-5f2a-4c19-8e7b-3c4d5e6f7a03',
  name: 'Comedy Night',
  startsAt: '2026-10-03T20:00:00.000Z',
  location: 'Downtown Theater',
  description: 'An evening of stand-up comedy with three headlining comedians.',
  totalAvailable: 0,
  tiers: [{ id: 'tier-front', name: 'Front Row', priceCents: 6000, capacity: 20, available: 0 }],
};

export const RESERVATION_ID = '9b2f4c1d-7e3a-4b5c-8d6e-0f1a2b3c4d5e';
export const ORDER_ID = 'c4d5e6f7-1a2b-4c3d-9e8f-7a6b5c4d3e2f';

/** A fresh hold that expires `minutesLeft` from now. */
export function makeHeldReservation(minutesLeft = 8): ReservationDetails {
  return {
    id: RESERVATION_ID,
    status: 'held',
    event: { id: festival.id, name: festival.name, startsAt: festival.startsAt, location: festival.location },
    tier: { id: 'tier-vip', name: 'VIP' },
    quantity: 2,
    unitPriceCents: 15000,
    totalPriceCents: 30000,
    currency: 'USD',
    customer: { name: 'Ada Lovelace', email: 'ada@example.com' },
    expiresAt: new Date(Date.now() + minutesLeft * 60_000).toISOString(),
    createdAt: new Date().toISOString(),
    orderId: null,
    order: null,
  };
}

export const confirmedOrder: Order = {
  id: ORDER_ID,
  reservationId: RESERVATION_ID,
  status: 'confirmed',
  event: { id: festival.id, name: festival.name, startsAt: festival.startsAt, location: festival.location },
  tier: { id: 'tier-vip', name: 'VIP' },
  quantity: 2,
  unitPriceCents: 15000,
  totalPriceCents: 30000,
  currency: 'USD',
  customer: { name: 'Ada Lovelace', email: 'ada@example.com' },
  createdAt: '2026-12-14T12:05:00.000Z',
  confirmedAt: '2026-12-14T12:05:01.000Z',
};
