import type { Db } from 'mongodb';
import type { Pool } from 'pg';

import { createContainer } from './container';
import { OrderRepository } from './repositories/orderRepository';
import { EventService } from './services/eventService';
import { MaintenanceService } from './services/maintenanceService';
import { ReservationService } from './services/reservationService';

describe('createContainer', () => {
  it('wires every service from a pool and a Mongo database', () => {
    const pool = { connect: jest.fn(), query: jest.fn() } as unknown as Pool;
    const mongoDb = { collection: jest.fn().mockReturnValue({}) } as unknown as Db;

    const container = createContainer({ pool, mongoDb, holdDurationSeconds: 600 });

    expect(container.eventService).toBeInstanceOf(EventService);
    expect(container.reservationService).toBeInstanceOf(ReservationService);
    expect(container.maintenanceService).toBeInstanceOf(MaintenanceService);
    expect(container.orders).toBeInstanceOf(OrderRepository);
    expect(mongoDb.collection).toHaveBeenCalledWith('orders');
  });
});
