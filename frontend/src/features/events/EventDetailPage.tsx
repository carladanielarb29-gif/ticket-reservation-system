import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined';
import { Button, Paper, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';

import { useGetEventQuery } from '../../api/ticketsApi';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { LoadingState } from '../../components/LoadingState';
import { parseApiError } from '../../utils/apiError';
import { formatDateTime } from '../../utils/format';
import { ReservationDialog } from './ReservationDialog';
import { TierCard } from './TierCard';

const backToEvents = (
  <Button component={RouterLink} to="/" startIcon={<ArrowBackIcon />}>
    All events
  </Button>
);

export function EventDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const { data: event, isLoading, error, refetch } = useGetEventQuery(id);
  // Store the id, not the tier, so the dialog always sees the latest availability.
  const [selectedTierId, setSelectedTierId] = useState<string | null>(null);

  if (isLoading) return <LoadingState label="Loading event…" />;

  if (error || !event) {
    const parsed = parseApiError(error);
    return parsed.status === 404 ? (
      <ErrorState
        title="Event not found"
        message="This event doesn't exist or is no longer listed."
        action={backToEvents}
      />
    ) : (
      <ErrorState title="Couldn't load this event" message={parsed.message} onRetry={refetch} action={backToEvents} />
    );
  }

  const selectedTier = event.tiers.find((tier) => tier.id === selectedTierId) ?? null;

  return (
    <Stack spacing={4}>
      <div>{backToEvents}</div>

      <Paper component="header" sx={{ p: { xs: 2.5, md: 4 } }}>
        <Typography variant="h4" component="h1" gutterBottom>
          {event.name}
        </Typography>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={{ xs: 1, sm: 3 }}
          sx={{ color: 'text.secondary', mb: 2 }}
        >
          <Stack direction="row" spacing={1} alignItems="center">
            <CalendarMonthOutlinedIcon fontSize="small" aria-hidden />
            <Typography>{formatDateTime(event.startsAt)}</Typography>
          </Stack>
          <Stack direction="row" spacing={1} alignItems="center">
            <PlaceOutlinedIcon fontSize="small" aria-hidden />
            <Typography>{event.location}</Typography>
          </Stack>
        </Stack>
        <Typography>{event.description}</Typography>
      </Paper>

      <section aria-labelledby="tiers-heading">
        <Typography id="tiers-heading" variant="h5" component="h2" sx={{ mb: 2 }}>
          Tickets
        </Typography>
        {event.tiers.length === 0 ? (
          <EmptyState title="No tickets on sale" description="Tickets for this event aren't available yet." />
        ) : (
          <Stack spacing={2}>
            {event.tiers.map((tier) => (
              <TierCard key={tier.id} tier={tier} onReserve={() => setSelectedTierId(tier.id)} />
            ))}
          </Stack>
        )}
      </section>

      <ReservationDialog
        key={selectedTierId ?? 'closed'}
        eventId={event.id}
        tier={selectedTier}
        onClose={() => setSelectedTierId(null)}
      />
    </Stack>
  );
}
