import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

import { API_BASE_URL } from '../api/ticketsApi';
import { comedyNight, festival } from './fixtures';

/** Builds a full API URL, so handlers read like the real routes. */
export const api = (path: string) => `${API_BASE_URL}${path}`;

export function apiError(status: number, code: string, message: string, extra: Record<string, unknown> = {}) {
  return HttpResponse.json({ error: { code, message, ...extra } }, { status });
}

// Sensible defaults; individual tests override with server.use(...).
export const server = setupServer(
  http.get(api('/events'), () => HttpResponse.json([festival, comedyNight])),
  http.get(api('/events/:id'), ({ params }) => {
    const event = [festival, comedyNight].find((e) => e.id === params.id);
    return event ? HttpResponse.json(event) : apiError(404, 'NOT_FOUND', 'Event not found');
  }),
);
