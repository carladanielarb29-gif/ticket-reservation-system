import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { festival, makeHeldReservation, RESERVATION_ID } from '../../test/fixtures';
import { renderWithProviders } from '../../test/renderWithProviders';
import { api, apiError, server } from '../../test/server';
import { ReservationDialog } from './ReservationDialog';

const vip = festival.tiers[0];

function renderDialog(onClose = vi.fn()) {
  const utils = renderWithProviders(<ReservationDialog eventId={festival.id} tier={vip} onClose={onClose} />, {
    route: '/events/x',
    path: '/events/:id',
  });
  return { ...utils, onClose };
}

async function fillAndSubmit(user: ReturnType<typeof renderDialog>['user']) {
  const dialog = within(screen.getByRole('dialog'));
  await user.type(dialog.getByLabelText('Full name'), 'Ada');
  await user.type(dialog.getByLabelText('Email'), 'ada@example.com');
  await user.click(dialog.getByRole('button', { name: 'Reserve tickets' }));
}

describe('ReservationDialog', () => {
  it('renders nothing without a tier', () => {
    renderWithProviders(<ReservationDialog eventId={festival.id} tier={null} onClose={vi.fn()} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows the tier price and hold duration', () => {
    renderDialog();
    expect(screen.getByRole('dialog', { name: 'Reserve VIP' })).toHaveTextContent(
      '$150.00 per ticket. Your tickets are held for 10 minutes',
    );
  });

  it('navigates to the new reservation on success', async () => {
    server.use(http.post(api('/reservations'), () => HttpResponse.json(makeHeldReservation(), { status: 201 })));
    const { user } = renderDialog();

    await fillAndSubmit(user);

    expect(await screen.findByTestId('location')).toHaveTextContent(`/reservations/${RESERVATION_ID}`);
  });

  it('maps 400 field errors back onto the form', async () => {
    server.use(
      http.post(api('/reservations'), () =>
        apiError(400, 'VALIDATION_ERROR', 'Request validation failed', {
          fields: { customerEmail: 'customerEmail must be a valid email address' },
        }),
      ),
    );
    const { user } = renderDialog();

    await fillAndSubmit(user);

    expect(await screen.findByText('customerEmail must be a valid email address')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Request validation failed');
  });

  it('shows the API message for other errors', async () => {
    server.use(
      http.post(api('/reservations'), () =>
        apiError(404, 'NOT_FOUND', 'Ticket tier not found for this event'),
      ),
    );
    const { user } = renderDialog();

    await fillAndSubmit(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('Ticket tier not found for this event');
  });

  it('closes via the cancel button', async () => {
    const { user, onClose } = renderDialog();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalled();
  });
});
