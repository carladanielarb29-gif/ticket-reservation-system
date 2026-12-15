import { render, screen } from '@testing-library/react';

import { ReservationStatusChip } from './ReservationStatusChip';

describe('ReservationStatusChip', () => {
  it.each([
    ['held', 'On hold'],
    ['confirmed', 'Confirmed'],
    ['cancelled', 'Cancelled'],
    ['expired', 'Expired'],
  ] as const)('labels %s as "%s"', (status, label) => {
    render(<ReservationStatusChip status={status} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });
});
