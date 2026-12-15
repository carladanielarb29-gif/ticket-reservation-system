import express from 'express';
import request from 'supertest';

import type { ReservationController } from '../controllers/reservationController';
import { createReservationRouter } from './reservationRoutes';

describe('createReservationRouter', () => {
  const reply = (label: string) => jest.fn((req, res) => res.json(`${label} ${req.params.id ?? ''}`.trim()));
  const controller = {
    create: reply('create'),
    getById: reply('get'),
    confirm: reply('confirm'),
    cancel: reply('cancel'),
  } as unknown as ReservationController;
  const app = express().use('/reservations', createReservationRouter(controller));

  it.each([
    ['post', '/reservations', 'create'],
    ['get', '/reservations/r1', 'get r1'],
    ['post', '/reservations/r1/confirm', 'confirm r1'],
    ['delete', '/reservations/r1', 'cancel r1'],
  ] as const)('%s %s goes to the right handler', async (method, path, expected) => {
    const res = await request(app)[method](path);
    expect(res.body).toBe(expected);
  });
});
