import request from 'supertest';

import { createApp, type AppServices } from './app';

function buildApp() {
  const services = {
    eventService: { listEvents: jest.fn().mockResolvedValue([]), getEvent: jest.fn() },
    reservationService: {},
  } as unknown as AppServices;
  return createApp(services, { corsOrigins: ['http://localhost:5173'] });
}

describe('createApp', () => {
  it('exposes a health check', async () => {
    const res = await request(buildApp()).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('allows the configured frontend origin', async () => {
    const res = await request(buildApp()).get('/events').set('Origin', 'http://localhost:5173');
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  it('does not advertise Express', async () => {
    const res = await request(buildApp()).get('/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('returns a JSON 404 for unknown routes', async () => {
    const res = await request(buildApp()).get('/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('rejects oversized bodies with 413', async () => {
    const res = await request(buildApp())
      .post('/reservations')
      .send({ customerName: 'x'.repeat(20_000) });
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });
});
