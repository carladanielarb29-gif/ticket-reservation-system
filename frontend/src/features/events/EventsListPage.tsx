import { Box, Typography } from '@mui/material';

import { useGetEventsQuery } from '../../api/ticketsApi';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { LoadingState } from '../../components/LoadingState';
import { parseApiError } from '../../utils/apiError';
import { EventCard } from './EventCard';

export function EventsListPage() {
  const { data: events, isLoading, error, refetch } = useGetEventsQuery();

  let content;
  if (isLoading) {
    content = <LoadingState label="Loading events…" />;
  } else if (error) {
    content = <ErrorState title="Couldn't load events" message={parseApiError(error).message} onRetry={refetch} />;
  } else if (!events || events.length === 0) {
    content = <EmptyState title="No events yet" description="Check back soon - new events are added regularly." />;
  } else {
    content = (
      <Box
        component="section"
        aria-label="Events"
        sx={{
          display: 'grid',
          gap: 3,
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' },
        }}
      >
        {events.map((event) => (
          <EventCard key={event.id} event={event} />
        ))}
      </Box>
    );
  }

  return (
    <>
      <Typography variant="h4" component="h1" gutterBottom>
        Events
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 4 }}>
        Pick an event to see ticket tiers and reserve your spot.
      </Typography>
      {content}
    </>
  );
}
