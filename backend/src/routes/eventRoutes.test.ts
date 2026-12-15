import express from 'express';
import request from 'supertest';

import type { EventController } from '../controllers/eventController';
import { createEventRouter } from './eventRoutes';

describe('createEventRouter', () => {
  it('maps GET / and GET /:id to the controller', async () => {
    const controller = {
      list: jest.fn((_req, res) => res.json('list')),
      getById: jest.fn((req, res) => res.json(`event ${req.params.id}`)),
    } as unknown as EventController;
    const app = express().use('/events', createEventRouter(controller));

    expect((await request(app).get('/events')).body).toBe('list');
    expect((await request(app).get('/events/abc')).body).toBe('event abc');
  });
});
