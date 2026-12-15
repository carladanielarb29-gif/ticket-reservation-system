import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import type { ReservationDetails } from '../../api/types';
import { confirmedOrder, festival, makeHeldReservation, ORDER_ID, RESERVATION_ID } from '../../test/fixtures';
import { renderWithProviders } from '../../test/renderWithProviders';
import { api, apiError, server } from '../../test/server';
import { formatTime } from '../../utils/format';
import { ReservationPage } from './ReservationPage';

function serveReservation(reservation: ReservationDetails) {
  server.use(http.get(api(`/reservations/${RESERVATION_ID}`), () => HttpResponse.json(reservation)));
}

function renderPage() {
  return renderWithProviders(<ReservationPage />, {
    route: `/reservations/${RESERVATION_ID}`,
    path: '/reservations/:id',
  });
}

describe('ReservationPage', () => {
  it('displays the hold details and its expiry time', async () => {
    const reservation = makeHeldReservation(8);
    serveReservation(reservation);
    renderPage();

    const summary = within(await screen.findByRole('region', { name: 'Reservation summary' }));
    expect(summary.getByRole('heading', { name: festival.name })).toBeInTheDocument();
    expect(summary.getByText('VIP')).toBeInTheDocument();
    expect(summary.getByText('2')).toBeInTheDocument();
    expect(summary.getByText('$300.00')).toBeInTheDocument();
    expect(summary.getByText('Ada Lovelace')).toBeInTheDocument();
    expect(summary.getByText('ada@example.com')).toBeInTheDocument();
    expect(summary.getByText('On hold')).toBeInTheDocument();
    expect(summary.getByText('Hold expires')).toBeInTheDocument();

    expect(screen.getByText(formatTime(reservation.expiresAt))).toBeInTheDocument();
    expect(screen.getByRole('timer')).toHaveTextContent(/^[78]:\d\d left$/);
  });

  it('confirms through the confirmReservation mutation and shows the order', async () => {
    serveReservation(makeHeldReservation());
    let confirmCalls = 0;
    server.use(
      http.post(api(`/reservations/${RESERVATION_ID}/confirm`), () => {
        confirmCalls += 1;
        // After confirming, the refetched reservation includes the order.
        serveReservation({ ...makeHeldReservation(), status: 'confirmed', orderId: ORDER_ID, order: confirmedOrder });
        return HttpResponse.json(confirmedOrder);
      }),
    );
    const { user, store } = renderPage();

    await user.click(await screen.findByRole('button', { name: 'Confirm order' }));

    const order = within(await screen.findByRole('alert', { name: 'Order details' }));
    expect(order.getByText('Your order is confirmed')).toBeInTheDocument();
    expect(order.getByText(ORDER_ID)).toBeInTheDocument();
    expect(order.getByText('Confirmed')).toBeInTheDocument();
    expect(confirmCalls).toBe(1);

    // The click went through the RTK Query mutation, which hit POST /reservations/:id/confirm exactly once.
    const mutations = Object.values(store.getState().ticketsApi.mutations);
    expect(mutations).toContainEqual(
      expect.objectContaining({
        endpointName: 'confirmReservation',
        status: 'fulfilled',
        data: confirmedOrder,
      }),
    );
    expect(store.getState().notifications.current?.message).toMatch(/order confirmed/i);
    expect(screen.queryByRole('button', { name: 'Confirm order' })).not.toBeInTheDocument();
  });

  it('switches to the expired view when confirming returns 410', async () => {
    serveReservation(makeHeldReservation());
    server.use(
      http.post(api(`/reservations/${RESERVATION_ID}/confirm`), () =>
        apiError(410, 'RESERVATION_EXPIRED', 'This reservation expired before it was confirmed'),
      ),
    );
    const { user } = renderPage();

    await user.click(await screen.findByRole('button', { name: 'Confirm order' }));

    expect(await screen.findByText('This hold has expired')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to event' })).toHaveAttribute('href', `/events/${festival.id}`);
  });

  it('shows an expired hold with a link back to the event', async () => {
    serveReservation({ ...makeHeldReservation(-1), status: 'expired' });
    renderPage();

    expect(await screen.findByText('This hold has expired')).toBeInTheDocument();
    expect(screen.getByText('Expired')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confirm order' })).not.toBeInTheDocument();
  });

  it('cancels a hold', async () => {
    serveReservation(makeHeldReservation());
    server.use(
      http.delete(api(`/reservations/${RESERVATION_ID}`), () => {
        const cancelled = { ...makeHeldReservation(), status: 'cancelled' as const };
        serveReservation(cancelled);
        return HttpResponse.json({ message: 'Reservation cancelled.', reservation: cancelled });
      }),
    );
    const { user } = renderPage();

    await user.click(await screen.findByRole('button', { name: 'Cancel reservation' }));

    expect(await screen.findByText('Reservation cancelled')).toBeInTheDocument();
  });

  it('shows API errors from actions', async () => {
    serveReservation(makeHeldReservation());
    server.use(
      http.post(api(`/reservations/${RESERVATION_ID}/confirm`), () =>
        apiError(409, 'RESERVATION_ALREADY_CONFIRMED', 'This reservation has already been confirmed'),
      ),
    );
    const { user } = renderPage();

    await user.click(await screen.findByRole('button', { name: 'Confirm order' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('This reservation has already been confirmed');
  });

  it('shows the order for an already-confirmed reservation', async () => {
    serveReservation({ ...makeHeldReservation(), status: 'confirmed', orderId: ORDER_ID, order: confirmedOrder });
    renderPage();

    expect(await screen.findByText(ORDER_ID)).toBeInTheDocument();
  });

  it('shows "not found" for an unknown reservation', async () => {
    server.use(
      http.get(api(`/reservations/${RESERVATION_ID}`), () => apiError(404, 'NOT_FOUND', 'Reservation not found')),
    );
    renderPage();

    expect(await screen.findByText('Reservation not found')).toBeInTheDocument();
  });

  it('shows a retryable error when loading fails', async () => {
    server.use(http.get(api(`/reservations/${RESERVATION_ID}`), () => HttpResponse.error()));
    renderPage();

    expect(await screen.findByText("Couldn't load your reservation")).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});
