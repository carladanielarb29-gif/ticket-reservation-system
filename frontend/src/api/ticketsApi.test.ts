import { http, HttpResponse } from 'msw';

import { setupStore } from '../app/store';
import { confirmedOrder, festival, makeHeldReservation, RESERVATION_ID } from '../test/fixtures';
import { api, server } from '../test/server';
import { ticketsApi } from './ticketsApi';

/** Records each request the API slice makes, as "METHOD path". */
function recordRequests() {
  const calls: string[] = [];
  server.events.on('request:start', ({ request }) => {
    calls.push(`${request.method} ${new URL(request.url).pathname}`);
  });
  return calls;
}

afterEach(() => server.events.removeAllListeners());

describe('ticketsApi', () => {
  it('getEvents fetches GET /events', async () => {
    const store = setupStore();
    const result = await store.dispatch(ticketsApi.endpoints.getEvents.initiate());
    expect(result.data).toHaveLength(2);
  });

  it('getEvent fetches GET /events/:id', async () => {
    const store = setupStore();
    const result = await store.dispatch(ticketsApi.endpoints.getEvent.initiate(festival.id));
    expect(result.data?.name).toBe(festival.name);
  });

  it('createReservation POSTs the body and refreshes the affected event', async () => {
    let body: unknown;
    server.use(
      http.post(api('/reservations'), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(makeHeldReservation(), { status: 201 });
      }),
    );
    const store = setupStore();
    const subscription = store.dispatch(ticketsApi.endpoints.getEvent.initiate(festival.id));
    await subscription;
    const calls = recordRequests();

    const request = {
      eventId: festival.id,
      tierId: 'tier-vip',
      quantity: 2,
      customerName: 'Ada',
      customerEmail: 'ada@example.com',
    };
    await store.dispatch(ticketsApi.endpoints.createReservation.initiate(request)).unwrap();

    expect(body).toEqual(request);
    await vi.waitFor(() => expect(calls).toContain(`GET /events/${festival.id}`));
    subscription.unsubscribe();
  });

  it('refreshes availability even when the reservation is rejected', async () => {
    server.use(
      http.post(api('/reservations'), () =>
        HttpResponse.json({ error: { code: 'INSUFFICIENT_AVAILABILITY', message: 'No' } }, { status: 409 }),
      ),
    );
    const store = setupStore();
    const subscription = store.dispatch(ticketsApi.endpoints.getEvent.initiate(festival.id));
    await subscription;
    const calls = recordRequests();

    await store.dispatch(
      ticketsApi.endpoints.createReservation.initiate({
        eventId: festival.id,
        tierId: 'tier-vip',
        quantity: 99,
        customerName: 'Ada',
        customerEmail: 'ada@example.com',
      }),
    );

    await vi.waitFor(() => expect(calls).toContain(`GET /events/${festival.id}`));
    subscription.unsubscribe();
  });

  it('getReservation, confirmReservation and cancelReservation hit the right routes', async () => {
    server.use(
      http.get(api(`/reservations/${RESERVATION_ID}`), () => HttpResponse.json(makeHeldReservation())),
      http.post(api(`/reservations/${RESERVATION_ID}/confirm`), () => HttpResponse.json(confirmedOrder)),
      http.delete(api(`/reservations/${RESERVATION_ID}`), () =>
        HttpResponse.json({ message: 'Cancelled', reservation: makeHeldReservation() }),
      ),
    );
    const store = setupStore();
    const calls = recordRequests();
    const args = { reservationId: RESERVATION_ID, eventId: festival.id };

    await store.dispatch(ticketsApi.endpoints.getReservation.initiate(RESERVATION_ID));
    const order = await store.dispatch(ticketsApi.endpoints.confirmReservation.initiate(args)).unwrap();
    const cancelled = await store.dispatch(ticketsApi.endpoints.cancelReservation.initiate(args)).unwrap();

    expect(order.id).toBe(confirmedOrder.id);
    expect(cancelled.message).toBe('Cancelled');
    expect(calls).toEqual(
      expect.arrayContaining([
        `GET /reservations/${RESERVATION_ID}`,
        `POST /reservations/${RESERVATION_ID}/confirm`,
        `DELETE /reservations/${RESERVATION_ID}`,
      ]),
    );
  });
});
