import request from 'supertest';

import { createApp, type AppServices } from '../app';
import { NotFoundError } from '../errors/AppError';
import { EVENT_ID, makeEvent, makeTierUsage } from '../testing/fixtures';
import { toEventView } from '../views/mappers';

function setup() {
  const eventService = { listEvents: jest.fn(), getEvent: jest.fn() } as unknown as jest.Mocked<
    AppServices['eventService']
  >;
  const reservationService = {} as AppServices['reservationService'];
  const app = createApp({ eventService, reservationService }, { corsOrigins: ['*'] });
  return { app, eventService };
}

const eventView = toEventView(makeEvent(), [makeTierUsage({ capacity: 50, heldQuantity: 2 })]);

describe('GET /events', () => {
  it('returns every event with per-tier availability', async () => {
    const { app, eventService } = setup();
    eventService.listEvents.mockResolvedValue([eventView]);

    const res = await request(app).get('/events');

    expect(res.status).toBe(200);
    expect(res.body).toEqual([eventView]);
    expect(res.body[0].tiers[0]).toMatchObject({ name: 'VIP', priceCents: 15000, capacity: 50, available: 48 });
  });

  it('returns an empty array when there are no events', async () => {
    const { app, eventService } = setup();
    eventService.listEvents.mockResolvedValue([]);

    const res = await request(app).get('/events');

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });
});

describe('GET /events/:id', () => {
  it('returns a single event', async () => {
    const { app, eventService } = setup();
    eventService.getEvent.mockResolvedValue(eventView);

    const res = await request(app).get(`/events/${EVENT_ID}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual(eventView);
    expect(eventService.getEvent).toHaveBeenCalledWith(EVENT_ID);
  });

  it('returns 404 when the event does not exist', async () => {
    const { app, eventService } = setup();
    eventService.getEvent.mockRejectedValue(new NotFoundError('Event not found'));

    const res = await request(app).get(`/events/${EVENT_ID}`);

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { code: 'NOT_FOUND', message: 'Event not found' } });
  });
});
