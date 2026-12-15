import { render, screen } from '@testing-library/react';

import { LoadingState } from './LoadingState';

describe('LoadingState', () => {
  it('announces a default label', () => {
    render(<LoadingState />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading…');
  });

  it('accepts a custom label', () => {
    render(<LoadingState label="Loading events…" />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading events…');
  });
});
