import { screen } from '@testing-library/react';

import { comedyNight, festival } from '../../test/fixtures';
import { renderWithProviders } from '../../test/renderWithProviders';
import { EventCard } from './EventCard';

describe('EventCard', () => {
  it('shows name, formatted date, location and total availability', () => {
    renderWithProviders(<EventCard event={festival} />);

    expect(screen.getByRole('heading', { name: 'Summer Music Festival' })).toBeInTheDocument();
    expect(screen.getByText('Sat, Oct 10, 2026, 6:00 PM UTC')).toBeInTheDocument();
    expect(screen.getByText('Central Park Amphitheater')).toBeInTheDocument();
    expect(screen.getByText('643 tickets available')).toBeInTheDocument();
  });

  it('uses the singular for one ticket', () => {
    renderWithProviders(<EventCard event={{ ...festival, totalAvailable: 1 }} />);
    expect(screen.getByText('1 ticket available')).toBeInTheDocument();
  });

  it('says sold out when nothing is left', () => {
    renderWithProviders(<EventCard event={comedyNight} />);
    expect(screen.getByText('Sold out')).toBeInTheDocument();
  });

  it('links to the event page', () => {
    renderWithProviders(<EventCard event={festival} />);
    expect(screen.getByRole('link')).toHaveAttribute('href', `/events/${festival.id}`);
  });
});
