import type { Queryable, TransactionRunner } from '../db/postgres';
import type { OrderRepository } from '../repositories/orderRepository';
import type { ReservationRepository } from '../repositories/reservationRepository';

export interface MaintenanceServiceDeps {
  db: Queryable;
  runInTransaction: TransactionRunner;
  reservations: ReservationRepository;
  orders: OrderRepository;
  /**
   * A pending order younger than this might belong to a confirmation that is
   * still in flight, so we leave it alone.
   */
  pendingOrderGraceMs?: number;
  now?: () => Date;
  logger?: Pick<Console, 'info' | 'error'>;
}

export interface MaintenanceReport {
  expiredHolds: number;
  ordersConfirmed: number;
  ordersRemoved: number;
}

/**
 * Background housekeeping. Nothing here is needed for correctness of
 * availability - that is computed from `expires_at` on every read - it just
 * keeps stored state tidy:
 *
 *  - lapsed holds get status `expired`
 *  - orders stuck in `pending` are either confirmed (Postgres committed) or
 *    removed (Postgres rolled back)
 */
export class MaintenanceService {
  private readonly graceMs: number;
  private readonly now: () => Date;
  private readonly logger: Pick<Console, 'info' | 'error'>;
  private running = false;

  constructor(private readonly deps: MaintenanceServiceDeps) {
    this.graceMs = deps.pendingOrderGraceMs ?? 60_000;
    this.now = deps.now ?? (() => new Date());
    this.logger = deps.logger ?? console;
  }

  async expireLapsedHolds(): Promise<number> {
    return this.deps.reservations.expireLapsedHolds(this.deps.db);
  }

  async reconcilePendingOrders(): Promise<{ confirmed: number; removed: number }> {
    const cutoff = new Date(this.now().getTime() - this.graceMs);
    const stale = await this.deps.orders.findPendingCreatedBefore(cutoff);

    let confirmed = 0;
    let removed = 0;
    for (const order of stale) {
      await this.deps.runInTransaction(async (tx) => {
        // Locking the reservation means we can't interleave with a confirm that's mid-flight for the same order.
        const reservation = await this.deps.reservations.findByIdForUpdate(tx, order.reservationId);

        if (reservation?.status === 'confirmed' && reservation.orderId === order._id) {
          await this.deps.orders.markConfirmed(order._id, this.now());
          confirmed += 1;
        } else if (await this.deps.orders.deletePending(order._id)) {
          removed += 1;
        }
      });
    }

    return { confirmed, removed };
  }

  async runOnce(): Promise<MaintenanceReport> {
    const expiredHolds = await this.expireLapsedHolds();
    const { confirmed, removed } = await this.reconcilePendingOrders();
    return { expiredHolds, ordersConfirmed: confirmed, ordersRemoved: removed };
  }

  /** Starts the periodic job. Returns a function that stops it. */
  start(intervalMs: number): () => void {
    const tick = async () => {
      // Skip a tick rather than pile up runs if one is slow.
      if (this.running) return;
      this.running = true;
      try {
        const report = await this.runOnce();
        if (report.expiredHolds || report.ordersConfirmed || report.ordersRemoved) {
          this.logger.info('Maintenance run', report);
        }
      } catch (err) {
        this.logger.error('Maintenance run failed', err);
      } finally {
        this.running = false;
      }
    };

    const timer = setInterval(() => void tick(), intervalMs);
    // Don't keep the process alive just for housekeeping.
    timer.unref();
    return () => clearInterval(timer);
  }
}
