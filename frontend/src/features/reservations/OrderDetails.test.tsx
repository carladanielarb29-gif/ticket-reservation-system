import { render, screen } from '@testing-library/react';

import { confirmedOrder, ORDER_ID } from '../../test/fixtures';
import { OrderDetails } from './OrderDetails';

describe('OrderDetails', () => {
  it('shows the order id, status and what was bought', () => {
    render(<OrderDetails order={confirmedOrder} />);

    expect(screen.getByText('Your order is confirmed')).toBeInTheDocument();
    expect(screen.getByText(ORDER_ID)).toBeInTheDocument();
    expect(screen.getByText('Confirmed')).toBeInTheDocument();
    expect(screen.getByText(/2 × VIP for Summer Music Festival/)).toBeInTheDocument();
    expect(screen.getByText('$300.00')).toBeInTheDocument();
    expect(screen.getByText('Confirmed on Mon, Dec 14, 2026, 12:05 PM UTC')).toBeInTheDocument();
  });

  it('labels a still-pending order as processing', () => {
    render(<OrderDetails order={{ ...confirmedOrder, status: 'pending', confirmedAt: null }} />);

    expect(screen.getByText('Processing')).toBeInTheDocument();
    expect(screen.queryByText(/Confirmed on/)).not.toBeInTheDocument();
  });
});
