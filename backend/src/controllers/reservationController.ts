import type { Request, Response } from 'express';

import type { ReservationService } from '../services/reservationService';
import { parseOrThrow } from '../validation/parse';
import { createReservationSchema } from '../validation/reservationSchemas';

type ReservationOperations = Pick<
  ReservationService,
  'createReservation' | 'getReservation' | 'confirmReservation' | 'cancelReservation'
>;

export class ReservationController {
  constructor(private readonly reservations: ReservationOperations) {}

  create = async (req: Request, res: Response): Promise<void> => {
    const input = parseOrThrow(createReservationSchema, req.body);
    const reservation = await this.reservations.createReservation(input);
    res.status(201).location(`/reservations/${reservation.id}`).json(reservation);
  };

  getById = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    res.json(await this.reservations.getReservation(req.params.id));
  };

  confirm = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    res.status(200).json(await this.reservations.confirmReservation(req.params.id));
  };

  cancel = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    const reservation = await this.reservations.cancelReservation(req.params.id);
    res.json({ message: 'Reservation cancelled. The held tickets are available again.', reservation });
  };
}
