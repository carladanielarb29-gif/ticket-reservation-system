import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';

import type {
  CancelReservationResponse,
  CreateReservationRequest,
  Order,
  ReservationActionArgs,
  Reservation,
  ReservationDetails,
  TicketEvent,
} from './types';

export const API_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

const EVENT_LIST = { type: 'Event', id: 'LIST' } as const;

/**
 * Every server call in the app goes through here. Cache invalidation is what
 * keeps availability fresh: anything that changes stock invalidates the
 * affected event (and the list), so those queries refetch on their own.
 */
export const ticketsApi = createApi({
  reducerPath: 'ticketsApi',
  baseQuery: fetchBaseQuery({ baseUrl: API_BASE_URL }),
  tagTypes: ['Event', 'Reservation'],
  endpoints: (build) => ({
    getEvents: build.query<TicketEvent[], void>({
      query: () => '/events',
      providesTags: (events = []) => [EVENT_LIST, ...events.map(({ id }) => ({ type: 'Event' as const, id }))],
    }),

    getEvent: build.query<TicketEvent, string>({
      query: (id) => `/events/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'Event', id }],
    }),

    createReservation: build.mutation<Reservation, CreateReservationRequest>({
      query: (body) => ({ url: '/reservations', method: 'POST', body }),
      // Invalidate on failure too: a 409 means our availability numbers are stale.
      invalidatesTags: (_result, _error, { eventId }) => [{ type: 'Event', id: eventId }, EVENT_LIST],
    }),

    getReservation: build.query<ReservationDetails, string>({
      query: (id) => `/reservations/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'Reservation', id }],
    }),

    confirmReservation: build.mutation<Order, ReservationActionArgs>({
      query: ({ reservationId }) => ({ url: `/reservations/${reservationId}/confirm`, method: 'POST' }),
      invalidatesTags: (_result, _error, { reservationId, eventId }) => [
        { type: 'Reservation', id: reservationId },
        { type: 'Event', id: eventId },
        EVENT_LIST,
      ],
    }),

    cancelReservation: build.mutation<CancelReservationResponse, ReservationActionArgs>({
      query: ({ reservationId }) => ({ url: `/reservations/${reservationId}`, method: 'DELETE' }),
      invalidatesTags: (_result, _error, { reservationId, eventId }) => [
        { type: 'Reservation', id: reservationId },
        { type: 'Event', id: eventId },
        EVENT_LIST,
      ],
    }),
  }),
});

export const {
  useGetEventsQuery,
  useGetEventQuery,
  useCreateReservationMutation,
  useGetReservationQuery,
  useConfirmReservationMutation,
  useCancelReservationMutation,
} = ticketsApi;
