import { render, screen } from '@testing-library/react';

import { makeHeldReservation } from '../../test/fixtures';
import { ReservationSummary } from './ReservationSummary';

describe('ReservationSummary', () => {
  const reservation = { ...makeHeldReservation(), expiresAt: '2026-12-14T12:10:00.000Z' };

  it('lists event, tier, quantity, prices and customer', () => {
    render(<ReservationSummary reservation={reservation} status="held" />);

    expect(screen.getByRole('heading', { name: 'Summer Music Festival' })).toBeInTheDocument();
    expect(screen.getByText('Sat, Oct 10, 2026, 6:00 PM UTC · Central Park Amphitheater')).toBeInTheDocument();
    expect(screen.getByText('VIP')).toBeInTheDocument();
    expect(screen.getByText('$150.00')).toBeInTheDocument();
    expect(screen.getByText('$300.00')).toBeInTheDocument();
    expect(screen.getByText('ada@example.com')).toBeInTheDocument();
  });

  it('shows the hold expiry for active holds', () => {
    render(<ReservationSummary reservation={reservation} status="held" />);
    expect(screen.getByText('Mon, Dec 14, 2026, 12:10 PM UTC')).toBeInTheDocument();
  });

  it('hides the hold expiry once confirmed', () => {
    render(<ReservationSummary reservation={reservation} status="confirmed" />);
    expect(screen.queryByText('Hold expires')).not.toBeInTheDocument();
    expect(screen.getByText('Confirmed')).toBeInTheDocument();
  });
});
