import type { Request, Response } from 'express';

import type { EventService } from '../services/eventService';

export class EventController {
  constructor(private readonly events: Pick<EventService, 'listEvents' | 'getEvent'>) {}

  list = async (_req: Request, res: Response): Promise<void> => {
    res.json(await this.events.listEvents());
  };

  getById = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    res.json(await this.events.getEvent(req.params.id));
  };
}
