import { act, render, screen } from '@testing-library/react';

import { ExpiryCountdown } from './ExpiryCountdown';

describe('ExpiryCountdown', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-14T12:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('shows the expiry time and counts down every second', () => {
    render(<ExpiryCountdown expiresAt="2026-12-14T12:01:05Z" />);

    expect(screen.getByText('12:01:05 PM')).toBeInTheDocument();
    expect(screen.getByRole('timer')).toHaveTextContent('1:05 left');

    act(() => vi.advanceTimersByTime(5_000));
    expect(screen.getByRole('timer')).toHaveTextContent('1:00 left');
  });

  it('calls onExpire once when time runs out', () => {
    const onExpire = vi.fn();
    render(<ExpiryCountdown expiresAt="2026-12-14T12:00:02Z" onExpire={onExpire} />);

    act(() => vi.advanceTimersByTime(5_000));

    expect(screen.getByRole('timer')).toHaveTextContent('expired');
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it('reports a hold that is already past its expiry straight away', () => {
    const onExpire = vi.fn();
    render(<ExpiryCountdown expiresAt="2026-12-14T11:59:00Z" onExpire={onExpire} />);

    expect(screen.getByRole('timer')).toHaveTextContent('expired');
    expect(onExpire).toHaveBeenCalledTimes(1);
  });
});
