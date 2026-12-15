import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { ErrorState } from './ErrorState';

describe('ErrorState', () => {
  it('renders the title and message', () => {
    render(<ErrorState title="Couldn't load events" message="Server is down" />);

    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't load events");
    expect(screen.getByRole('alert')).toHaveTextContent('Server is down');
  });

  it('falls back to a generic title', () => {
    render(<ErrorState message="Oops" />);
    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
  });

  it('offers a retry button only when onRetry is given', async () => {
    const onRetry = vi.fn();
    const { rerender } = render(<ErrorState message="Oops" />);
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();

    rerender(<ErrorState message="Oops" onRetry={onRetry} />);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('renders an extra action', () => {
    render(<ErrorState message="Oops" action={<button>Go home</button>} />);
    expect(screen.getByRole('button', { name: 'Go home' })).toBeInTheDocument();
  });
});
