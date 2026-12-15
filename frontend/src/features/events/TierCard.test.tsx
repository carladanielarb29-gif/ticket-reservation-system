import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { festival } from '../../test/fixtures';
import { TierCard } from './TierCard';

const [vip, , earlyBird] = festival.tiers;

describe('TierCard', () => {
  it('shows name, price and availability', () => {
    render(<TierCard tier={vip} onReserve={vi.fn()} />);

    expect(screen.getByRole('heading', { name: 'VIP' })).toBeInTheDocument();
    expect(screen.getByText('$150.00')).toBeInTheDocument();
    expect(screen.getByText(/available/)).toHaveTextContent('43 of 50 available');
  });

  it('calls onReserve with the tier', async () => {
    const onReserve = vi.fn();
    render(<TierCard tier={vip} onReserve={onReserve} />);

    await userEvent.click(screen.getByRole('button', { name: 'Reserve VIP' }));

    expect(onReserve).toHaveBeenCalledWith(vip);
  });

  it('disables reserving a sold-out tier', () => {
    render(<TierCard tier={earlyBird} onReserve={vi.fn()} />);

    expect(screen.getByText('Sold out')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reserve Early Bird' })).toBeDisabled();
  });
});
