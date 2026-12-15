import { screen, within } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';

import { comedyNight, festival } from '../../test/fixtures';
import { renderWithProviders } from '../../test/renderWithProviders';
import { api, apiError, server } from '../../test/server';
import { EventsListPage } from './EventsListPage';

describe('EventsListPage', () => {
  it('renders an event card for each event in the store', async () => {
    const { store } = renderWithProviders(<EventsListPage />);

    const cards = await screen.findAllByRole('article');
    expect(cards).toHaveLength(2);

    const first = within(cards[0]);
    expect(first.getByRole('heading', { name: festival.name })).toBeInTheDocument();
    expect(first.getByText('Sat, Oct 10, 2026, 6:00 PM UTC')).toBeInTheDocument();
    expect(first.getByText(festival.location)).toBeInTheDocument();
    expect(first.getByText('643 tickets available')).toBeInTheDocument();

    expect(within(cards[1]).getByText('Sold out')).toBeInTheDocument();

    // The cards come from the RTK Query cache, not from local component state.
    const cached = store.getState().ticketsApi.queries['getEvents(undefined)'];
    expect(cached?.data).toEqual([festival, comedyNight]);
  });

  it('links each card to its detail page', async () => {
    renderWithProviders(<EventsListPage />);

    const link = await screen.findByRole('link', { name: new RegExp(festival.name) });
    expect(link).toHaveAttribute('href', `/events/${festival.id}`);
  });

  it('shows a loading state while fetching', async () => {
    server.use(
      http.get(api('/events'), async () => {
        await delay(50);
        return HttpResponse.json([]);
      }),
    );
    renderWithProviders(<EventsListPage />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading events…');
    expect(await screen.findByText('No events yet')).toBeInTheDocument();
  });

  it('shows an empty state when there are no events', async () => {
    server.use(http.get(api('/events'), () => HttpResponse.json([])));
    renderWithProviders(<EventsListPage />);

    expect(await screen.findByText('No events yet')).toBeInTheDocument();
  });

  it('shows an error state with a retry when the API fails', async () => {
    server.use(http.get(api('/events'), () => apiError(500, 'INTERNAL_ERROR', 'Something went wrong on our side')));
    const { user } = renderWithProviders(<EventsListPage />);

    expect(await screen.findByText("Couldn't load events")).toBeInTheDocument();
    expect(screen.getByText('Something went wrong on our side')).toBeInTheDocument();

    server.resetHandlers();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findAllByRole('article')).toHaveLength(2);
  });

  it('explains a network failure in plain words', async () => {
    server.use(http.get(api('/events'), () => HttpResponse.error()));
    renderWithProviders(<EventsListPage />);

    expect(await screen.findByText(/couldn't reach the server/i)).toBeInTheDocument();
  });
});
