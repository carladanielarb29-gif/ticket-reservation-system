import express from 'express';
import request from 'supertest';

import { ConflictError, ValidationError } from '../errors/AppError';
import { createErrorHandler, notFoundHandler } from './errorHandler';

function appThatThrows(error: unknown) {
  const logger = { error: jest.fn() };
  const app = express();
  app.use(express.json());
  app.post('/boom', () => {
    throw error;
  });
  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));
  return { app, logger };
}

describe('error handling middleware', () => {
  it('renders AppErrors with their status, code and details', async () => {
    const { app } = appThatThrows(
      new ConflictError('INSUFFICIENT_AVAILABILITY', 'Not enough', { available: 1, requested: 3 }),
    );

    const res = await request(app).post('/boom');

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      error: { code: 'INSUFFICIENT_AVAILABILITY', message: 'Not enough', available: 1, requested: 3 },
    });
  });

  it('renders field-level validation errors', async () => {
    const { app } = appThatThrows(new ValidationError({ quantity: 'must be positive' }));

    const res = await request(app).post('/boom');

    expect(res.status).toBe(400);
    expect(res.body.error.fields).toEqual({ quantity: 'must be positive' });
  });

  it('turns malformed JSON into a 400', async () => {
    const { app } = appThatThrows(new Error('unused'));

    const res = await request(app).post('/boom').set('Content-Type', 'application/json').send('{"broken"');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });

  it('hides unexpected errors behind a generic 500 and logs them', async () => {
    const { app, logger } = appThatThrows(new Error('relation "x" does not exist'));

    const res = await request(app).post('/boom');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong on our side' } });
    expect(JSON.stringify(res.body)).not.toContain('relation');
    expect(logger.error).toHaveBeenCalled();
  });

  it('returns 404 for unknown routes', async () => {
    const { app } = appThatThrows(new Error('unused'));

    const res = await request(app).get('/nope');

    expect(res.status).toBe(404);
    expect(res.body.error).toMatchObject({ code: 'NOT_FOUND', message: 'Route GET /nope does not exist' });
  });
});
