import { screen } from '@testing-library/react';

import { App } from './App';
import { festival } from './test/fixtures';
import { renderWithProviders } from './test/renderWithProviders';

describe('App routing', () => {
  it('renders the events list at /', async () => {
    renderWithProviders(<App />, { route: '/' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Events' })).toBeInTheDocument();
  });

  it('renders the event detail at /events/:id', async () => {
    renderWithProviders(<App />, { route: `/events/${festival.id}` });
    expect(await screen.findByRole('heading', { level: 1, name: festival.name })).toBeInTheDocument();
  });

  it('navigates from a card to the detail page', async () => {
    const { user } = renderWithProviders(<App />, { route: '/' });

    await user.click(await screen.findByRole('link', { name: new RegExp(festival.name) }));

    expect(await screen.findByRole('heading', { level: 2, name: 'Tickets' })).toBeInTheDocument();
  });

  it('renders a not-found page for unknown URLs', () => {
    renderWithProviders(<App />, { route: '/nope' });
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });
});
