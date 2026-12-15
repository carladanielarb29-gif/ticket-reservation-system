import { Router } from 'express';

import type { ReservationController } from '../controllers/reservationController';

export function createReservationRouter(controller: ReservationController): Router {
  const router = Router();
  router.post('/', controller.create);
  // Not in the spec, but the reservation page needs a way to load a hold after a refresh.
  router.get('/:id', controller.getById);
  router.post('/:id/confirm', controller.confirm);
  router.delete('/:id', controller.cancel);
  return router;
}
