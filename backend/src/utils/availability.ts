export interface TierUsageCounts {
  capacity: number;
  /** Tickets in confirmed orders. */
  confirmedQuantity: number;
  /** Tickets in holds that are still `held` and have not reached `expires_at`. */
  heldQuantity: number;
}

/**
 * available = capacity - confirmed_orders - active_holds
 *
 * The counts come from a single SQL aggregate (see TierRepository), so the
 * "is this hold still active" decision is made by the database clock, not ours.
 *
 * The floor at zero is purely defensive: with the tier lock in place the sum
 * can't exceed capacity, but if someone lowers a capacity by hand we'd rather
 * show "0 left" than "-3 left".
 */
export function calculateAvailable({ capacity, confirmedQuantity, heldQuantity }: TierUsageCounts): number {
  return Math.max(0, capacity - confirmedQuantity - heldQuantity);
}
