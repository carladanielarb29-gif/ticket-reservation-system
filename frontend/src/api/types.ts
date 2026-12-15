// Mirrors the backend's response shapes (backend/src/views/mappers.ts).
// Money is always integer cents; dates are ISO-8601 strings in UTC.

export type ReservationStatus = 'held' | 'confirmed' | 'cancelled' | 'expired';
export type OrderStatus = 'pending' | 'confirmed';

export interface Tier {
  id: string;
  name: string;
  priceCents: number;
  capacity: number;
  available: number;
}

/** Called TicketEvent rather than Event so it doesn't shadow the DOM's Event type. */
export interface TicketEvent {
  id: string;
  name: string;
  startsAt: string;
  location: string;
  description: string;
  totalAvailable: number;
  tiers: Tier[];
}

export interface EventRef {
  id: string;
  name: string;
  startsAt: string;
  location: string;
}

export interface Customer {
  name: string;
  email: string;
}

export interface Reservation {
  id: string;
  status: ReservationStatus;
  event: EventRef;
  tier: { id: string; name: string };
  quantity: number;
  unitPriceCents: number;
  totalPriceCents: number;
  currency: string;
  customer: Customer;
  expiresAt: string;
  createdAt: string;
  orderId: string | null;
}

export interface Order {
  id: string;
  reservationId: string;
  status: OrderStatus;
  event: EventRef;
  tier: { id: string; name: string };
  quantity: number;
  unitPriceCents: number;
  totalPriceCents: number;
  currency: string;
  customer: Customer;
  createdAt: string;
  confirmedAt: string | null;
}

export interface ReservationDetails extends Reservation {
  order: Order | null;
}

export interface CreateReservationRequest {
  eventId: string;
  tierId: string;
  quantity: number;
  customerName: string;
  customerEmail: string;
}

/** Confirm and cancel also carry the event id so we know which event's availability to refresh. */
export interface ReservationActionArgs {
  reservationId: string;
  eventId: string;
}

export interface CancelReservationResponse {
  message: string;
  reservation: Reservation;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    fields?: Record<string, string>;
    [detail: string]: unknown;
  };
}
