import type { EventRecord } from '../repositories/eventRepository';
import type { OrderDocument, OrderStatus } from '../repositories/orderRepository';
import type { ReservationRecord, ReservationStatus } from '../repositories/reservationRepository';
import type { TierUsage } from '../repositories/tierRepository';
import { calculateAvailable } from '../utils/availability';

// Everything is priced in a single currency for now. Money travels as integer cents end to end.
export const CURRENCY = 'USD';

export interface TierView {
  id: string;
  name: string;
  priceCents: number;
  capacity: number;
  available: number;
}

export interface EventView {
  id: string;
  name: string;
  startsAt: string;
  location: string;
  description: string;
  totalAvailable: number;
  tiers: TierView[];
}

export interface EventRef {
  id: string;
  name: string;
  startsAt: string;
  location: string;
}

export interface ReservationView {
  id: string;
  status: ReservationStatus;
  event: EventRef;
  tier: { id: string; name: string };
  quantity: number;
  unitPriceCents: number;
  totalPriceCents: number;
  currency: string;
  customer: { name: string; email: string };
  expiresAt: string;
  createdAt: string;
  orderId: string | null;
}

export interface OrderView {
  id: string;
  reservationId: string;
  status: OrderStatus;
  event: EventRef;
  tier: { id: string; name: string };
  quantity: number;
  unitPriceCents: number;
  totalPriceCents: number;
  currency: string;
  customer: { name: string; email: string };
  createdAt: string;
  confirmedAt: string | null;
}

export function toTierView(tier: TierUsage): TierView {
  return {
    id: tier.id,
    name: tier.name,
    priceCents: tier.priceCents,
    capacity: tier.capacity,
    available: calculateAvailable(tier),
  };
}

export function toEventView(event: EventRecord, tiers: TierUsage[]): EventView {
  const tierViews = tiers.map(toTierView);
  return {
    id: event.id,
    name: event.name,
    startsAt: event.startsAt.toISOString(),
    location: event.location,
    description: event.description,
    totalAvailable: tierViews.reduce((sum, tier) => sum + tier.available, 0),
    tiers: tierViews,
  };
}

export function toReservationView(reservation: ReservationRecord): ReservationView {
  return {
    id: reservation.id,
    status: reservation.status,
    event: {
      id: reservation.eventId,
      name: reservation.eventName,
      startsAt: reservation.eventStartsAt.toISOString(),
      location: reservation.eventLocation,
    },
    tier: { id: reservation.tierId, name: reservation.tierName },
    quantity: reservation.quantity,
    unitPriceCents: reservation.unitPriceCents,
    totalPriceCents: reservation.unitPriceCents * reservation.quantity,
    currency: CURRENCY,
    customer: { name: reservation.customerName, email: reservation.customerEmail },
    expiresAt: reservation.expiresAt.toISOString(),
    createdAt: reservation.createdAt.toISOString(),
    orderId: reservation.orderId,
  };
}

export function toOrderView(order: OrderDocument): OrderView {
  return {
    id: order._id,
    reservationId: order.reservationId,
    status: order.status,
    event: { ...order.event, startsAt: order.event.startsAt.toISOString() },
    tier: order.tier,
    quantity: order.quantity,
    unitPriceCents: order.unitPriceCents,
    totalPriceCents: order.totalPriceCents,
    currency: order.currency,
    customer: order.customer,
    createdAt: order.createdAt.toISOString(),
    confirmedAt: order.confirmedAt ? order.confirmedAt.toISOString() : null,
  };
}
