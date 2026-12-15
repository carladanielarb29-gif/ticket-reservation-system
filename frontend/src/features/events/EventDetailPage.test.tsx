import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import type { CreateReservationRequest } from '../../api/types';
import { festival, makeHeldReservation, RESERVATION_ID } from '../../test/fixtures';
import { renderWithProviders } from '../../test/renderWithProviders';
import { api, apiError, server } from '../../test/server';
import { EventDetailPage } from './EventDetailPage';

function renderDetail(eventId = festival.id) {
  return renderWithProviders(<EventDetailPage />, { route: `/events/${eventId}`, path: '/events/:id' });
}

describe('EventDetailPage', () => {
  it('shows the event header', async () => {
    renderDetail();

    expect(await screen.findByRole('heading', { level: 1, name: festival.name })).toBeInTheDocument();
    expect(screen.getByText('Sat, Oct 10, 2026, 6:00 PM UTC')).toBeInTheDocument();
    expect(screen.getByText(festival.location)).toBeInTheDocument();
    expect(screen.getByText(festival.description)).toBeInTheDocument();
  });

  it('lists every tier with its price and availability', async () => {
    renderDetail();

    const vip = within(await screen.findByRole('article', { name: 'VIP' }));
    expect(vip.getByText('$150.00')).toBeInTheDocument();
    expect(vip.getByText(/of 50 available/)).toHaveTextContent('43 of 50 available');

    const earlyBird = within(screen.getByRole('article', { name: 'Early Bird' }));
    expect(earlyBird.getByText('Sold out')).toBeInTheDocument();
    expect(earlyBird.getByRole('button', { name: 'Reserve Early Bird' })).toBeDisabled();
  });

  it('shows "Event not found" for a 404', async () => {
    renderDetail('00000000-0000-4000-8000-000000000000');

    expect(await screen.findByText('Event not found')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /all events/i })).toHaveAttribute('href', '/');
  });

  it('shows a retryable error for other failures', async () => {
    server.use(http.get(api('/events/:id'), () => apiError(500, 'INTERNAL_ERROR', 'Server exploded')));
    renderDetail();

    expect(await screen.findByText("Couldn't load this event")).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('reserves tickets and navigates to the reservation page', async () => {
    let received: CreateReservationRequest | undefined;
    server.use(
      http.post(api('/reservations'), async ({ request }) => {
        received = (await request.json()) as CreateReservationRequest;
        return HttpResponse.json(makeHeldReservation(), { status: 201 });
      }),
    );
    const { user } = renderDetail();

    await user.click(await screen.findByRole('button', { name: 'Reserve VIP' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Reserve VIP' }));
    await user.clear(dialog.getByLabelText('Quantity'));
    await user.type(dialog.getByLabelText('Quantity'), '2');
    await user.type(dialog.getByLabelText('Full name'), 'Ada Lovelace');
    await user.type(dialog.getByLabelText('Email'), 'ada@example.com');
    await user.click(dialog.getByRole('button', { name: 'Reserve tickets' }));

    expect(await screen.findByTestId('location')).toHaveTextContent(`/reservations/${RESERVATION_ID}`);
    expect(received).toEqual({
      eventId: festival.id,
      tierId: 'tier-vip',
      quantity: 2,
      customerName: 'Ada Lovelace',
      customerEmail: 'ada@example.com',
    });
  });

  it('handles a 409 by explaining it and refreshing availability', async () => {
    let eventFetches = 0;
    server.use(
      http.get(api('/events/:id'), () => {
        eventFetches += 1;
        // The second fetch (after the 409) sees the new, lower availability.
        const vip = { ...festival.tiers[0], available: eventFetches === 1 ? 43 : 1 };
        return HttpResponse.json({ ...festival, tiers: [vip, ...festival.tiers.slice(1)] });
      }),
      http.post(api('/reservations'), () =>
        apiError(409, 'INSUFFICIENT_AVAILABILITY', 'Only 1 ticket(s) left', { available: 1, requested: 3 }),
      ),
    );
    const { user } = renderDetail();

    await user.click(await screen.findByRole('button', { name: 'Reserve VIP' }));
    const dialog = within(screen.getByRole('dialog'));
    await user.clear(dialog.getByLabelText('Quantity'));
    await user.type(dialog.getByLabelText('Quantity'), '3');
    await user.type(dialog.getByLabelText('Full name'), 'Ada');
    await user.type(dialog.getByLabelText('Email'), 'ada@example.com');
    await user.click(dialog.getByRole('button', { name: 'Reserve tickets' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'Not enough tickets left: you asked for 3, but only 1 are available now.',
    );
    await waitFor(() => expect(eventFetches).toBe(2));
    expect(await screen.findByText(/of 50 available/)).toHaveTextContent('1 of 50 available');
    expect(dialog.getByText('Up to 1 available')).toBeInTheDocument();
  });
});
