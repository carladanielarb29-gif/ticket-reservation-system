import type { Db } from 'mongodb';
import type { Pool } from 'pg';

import { createTransactionRunner } from './db/postgres';
import { EventRepository } from './repositories/eventRepository';
import { OrderRepository } from './repositories/orderRepository';
import { ReservationRepository } from './repositories/reservationRepository';
import { TierRepository } from './repositories/tierRepository';
import { EventService } from './services/eventService';
import { MaintenanceService } from './services/maintenanceService';
import { ReservationService } from './services/reservationService';

export interface ContainerOptions {
  pool: Pool;
  mongoDb: Db;
  holdDurationSeconds: number;
}

export interface Container {
  orders: OrderRepository;
  eventService: EventService;
  reservationService: ReservationService;
  maintenanceService: MaintenanceService;
}

/** Plain constructor injection - small enough that a DI framework would be more ceremony than help. */
export function createContainer({ pool, mongoDb, holdDurationSeconds }: ContainerOptions): Container {
  const runInTransaction = createTransactionRunner(pool);

  const events = new EventRepository();
  const tiers = new TierRepository();
  const reservations = new ReservationRepository();
  const orders = OrderRepository.fromDb(mongoDb);

  return {
    orders,
    eventService: new EventService(pool, events, tiers),
    reservationService: new ReservationService({
      db: pool,
      runInTransaction,
      events,
      tiers,
      reservations,
      orders,
      holdDurationSeconds,
    }),
    maintenanceService: new MaintenanceService({ db: pool, runInTransaction, reservations, orders }),
  };
}
