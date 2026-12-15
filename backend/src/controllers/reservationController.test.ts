import request from 'supertest';

import { createApp, type AppServices } from '../app';
import { ConflictError, GoneError, NotFoundError } from '../errors/AppError';
import { EVENT_ID, ORDER_ID, RESERVATION_ID, TIER_ID, makeOrder, makeReservation } from '../testing/fixtures';
import { toOrderView, toReservationView } from '../views/mappers';

function setup() {
  const reservationService = {
    createReservation: jest.fn(),
    getReservation: jest.fn(),
    confirmReservation: jest.fn(),
    cancelReservation: jest.fn(),
  } as unknown as jest.Mocked<AppServices['reservationService']>;
  const eventService = { listEvents: jest.fn(), getEvent: jest.fn() } as unknown as AppServices['eventService'];
  const app = createApp({ eventService, reservationService }, { corsOrigins: ['*'], logger: { error: jest.fn() } });
  return { app, reservationService };
}

const body = {
  eventId: EVENT_ID,
  tierId: TIER_ID,
  quantity: 2,
  customerName: 'Ada Lovelace',
  customerEmail: 'ada@example.com',
};

describe('POST /reservations', () => {
  it('returns 201 with the created hold and a Location header', async () => {
    const { app, reservationService } = setup();
    const view = toReservationView(makeReservation());
    reservationService.createReservation.mockResolvedValue(view);

    const res = await request(app).post('/reservations').send(body);

    expect(res.status).toBe(201);
    expect(res.headers.location).toBe(`/reservations/${RESERVATION_ID}`);
    expect(res.body).toEqual(view);
    expect(reservationService.createReservation).toHaveBeenCalledWith(body);
  });

  it('returns 400 with field-level messages and never reaches the service', async () => {
    const { app, reservationService } = setup();

    const res = await request(app)
      .post('/reservations')
      .send({ ...body, quantity: 0, customerEmail: 'nope', customerName: '' });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      fields: {
        quantity: 'quantity must be a positive integer',
        customerEmail: 'customerEmail must be a valid email address',
        customerName: 'customerName is required',
      },
    });
    expect(reservationService.createReservation).not.toHaveBeenCalled();
  });

  it('returns 400 when the body is missing entirely', async () => {
    const { app } = setup();

    const res = await request(app).post('/reservations');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 409 with availability details when there are not enough tickets', async () => {
    const { app, reservationService } = setup();
    reservationService.createReservation.mockRejectedValue(
      new ConflictError('INSUFFICIENT_AVAILABILITY', 'Only 1 left', { available: 1, requested: 2 }),
    );

    const res = await request(app).post('/reservations').send(body);

    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({ code: 'INSUFFICIENT_AVAILABILITY', available: 1, requested: 2 });
  });

  it('returns 404 when the event or tier does not exist', async () => {
    const { app, reservationService } = setup();
    reservationService.createReservation.mockRejectedValue(
      new NotFoundError('Event not found', { fields: { eventId: 'Event does not exist' } }),
    );

    const res = await request(app).post('/reservations').send(body);

    expect(res.status).toBe(404);
    expect(res.body.error.fields).toEqual({ eventId: 'Event does not exist' });
  });
});

describe('GET /reservations/:id', () => {
  it('returns the reservation with its order', async () => {
    const { app, reservationService } = setup();
    const details = { ...toReservationView(makeReservation()), order: null };
    reservationService.getReservation.mockResolvedValue(details);

    const res = await request(app).get(`/reservations/${RESERVATION_ID}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual(details);
  });

  it('returns 404 for an unknown reservation', async () => {
    const { app, reservationService } = setup();
    reservationService.getReservation.mockRejectedValue(new NotFoundError('Reservation not found'));

    expect((await request(app).get(`/reservations/${RESERVATION_ID}`)).status).toBe(404);
  });
});

describe('POST /reservations/:id/confirm', () => {
  it('returns 200 with the created order', async () => {
    const { app, reservationService } = setup();
    const order = toOrderView(makeOrder({ status: 'confirmed' }));
    reservationService.confirmReservation.mockResolvedValue(order);

    const res = await request(app).post(`/reservations/${RESERVATION_ID}/confirm`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: ORDER_ID, reservationId: RESERVATION_ID, status: 'confirmed' });
    expect(reservationService.confirmReservation).toHaveBeenCalledWith(RESERVATION_ID);
  });

  it.each([
    [new NotFoundError('Reservation not found'), 404],
    [new GoneError('RESERVATION_EXPIRED', 'Expired'), 410],
    [new ConflictError('RESERVATION_ALREADY_CONFIRMED', 'Already confirmed'), 409],
  ])('maps %s to %i', async (error, status) => {
    const { app, reservationService } = setup();
    reservationService.confirmReservation.mockRejectedValue(error);

    const res = await request(app).post(`/reservations/${RESERVATION_ID}/confirm`);

    expect(res.status).toBe(status);
    expect(res.body.error.code).toBe(error.code);
  });
});

describe('DELETE /reservations/:id', () => {
  it('returns 200 with a confirmation message', async () => {
    const { app, reservationService } = setup();
    const view = toReservationView(makeReservation({ status: 'cancelled' }));
    reservationService.cancelReservation.mockResolvedValue(view);

    const res = await request(app).delete(`/reservations/${RESERVATION_ID}`);

    expect(res.status).toBe(200);
    expect(res.body.message).toMatch(/cancelled/i);
    expect(res.body.reservation.status).toBe('cancelled');
  });

  it.each([
    [new NotFoundError('Reservation not found'), 404],
    [new ConflictError('RESERVATION_ALREADY_CONFIRMED', 'Already confirmed'), 409],
    [new ConflictError('RESERVATION_EXPIRED', 'Expired'), 409],
  ])('maps %s to %i', async (error, status) => {
    const { app, reservationService } = setup();
    reservationService.cancelReservation.mockRejectedValue(error);

    expect((await request(app).delete(`/reservations/${RESERVATION_ID}`)).status).toBe(status);
  });
});
