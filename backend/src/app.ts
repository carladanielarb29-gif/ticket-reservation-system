import cors from 'cors';
import express, { type Express } from 'express';

import { EventController } from './controllers/eventController';
import { ReservationController } from './controllers/reservationController';
import { createErrorHandler, notFoundHandler } from './middleware/errorHandler';
import { createEventRouter } from './routes/eventRoutes';
import { createReservationRouter } from './routes/reservationRoutes';
import type { EventService } from './services/eventService';
import type { ReservationService } from './services/reservationService';

export interface AppServices {
  eventService: Pick<EventService, 'listEvents' | 'getEvent'>;
  reservationService: Pick<
    ReservationService,
    'createReservation' | 'getReservation' | 'confirmReservation' | 'cancelReservation'
  >;
}

export interface AppOptions {
  corsOrigins: string[];
  logger?: Pick<Console, 'error'>;
}

/**
 * Builds the Express app from already-constructed services. Keeping this free
 * of any database wiring is what lets the HTTP tests run against mocks.
 */
export function createApp(services: AppServices, options: AppOptions): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(cors({ origin: options.corsOrigins }));
  app.use(express.json({ limit: '10kb' }));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  app.use('/events', createEventRouter(new EventController(services.eventService)));
  app.use('/reservations', createReservationRouter(new ReservationController(services.reservationService)));

  app.use(notFoundHandler);
  app.use(createErrorHandler(options.logger));

  return app;
}
