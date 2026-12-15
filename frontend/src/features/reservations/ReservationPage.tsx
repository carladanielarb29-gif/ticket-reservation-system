import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { Alert, AlertTitle, Button, Paper, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';

import {
  useCancelReservationMutation,
  useConfirmReservationMutation,
  useGetReservationQuery,
} from '../../api/ticketsApi';
import type { ReservationStatus } from '../../api/types';
import { useAppDispatch } from '../../app/hooks';
import { ErrorState } from '../../components/ErrorState';
import { LoadingState } from '../../components/LoadingState';
import { parseApiError } from '../../utils/apiError';
import { showNotification } from '../notifications/notificationsSlice';
import { ExpiryCountdown } from './ExpiryCountdown';
import { OrderDetails } from './OrderDetails';
import { ReservationSummary } from './ReservationSummary';

export function ReservationPage() {
  const { id = '' } = useParams<{ id: string }>();
  const dispatch = useAppDispatch();

  const { data: reservation, isLoading, error, refetch } = useGetReservationQuery(id);
  const [confirmReservation, confirmState] = useConfirmReservationMutation();
  const [cancelReservation, cancelState] = useCancelReservationMutation();
  // Flipped by the countdown so the UI reacts the second time runs out, before the refetch lands.
  const [holdLapsed, setHoldLapsed] = useState(false);

  if (isLoading) return <LoadingState label="Loading your reservation…" />;

  if (error || !reservation) {
    const parsed = parseApiError(error);
    const home = (
      <Button component={RouterLink} to="/" startIcon={<ArrowBackIcon />}>
        Browse events
      </Button>
    );
    return parsed.status === 404 ? (
      <ErrorState
        title="Reservation not found"
        message="We couldn't find a reservation with this link."
        action={home}
      />
    ) : (
      <ErrorState title="Couldn't load your reservation" message={parsed.message} onRetry={refetch} action={home} />
    );
  }

  const actionError = confirmState.error ?? cancelState.error;
  const parsedActionError = actionError ? parseApiError(actionError) : null;
  const order = confirmState.data ?? reservation.order;

  let status: ReservationStatus = reservation.status;
  if (order) status = 'confirmed';
  else if (status === 'held' && (holdLapsed || parsedActionError?.status === 410)) status = 'expired';

  const busy = confirmState.isLoading || cancelState.isLoading;
  const eventLink = `/events/${reservation.event.id}`;
  const actionArgs = { reservationId: reservation.id, eventId: reservation.event.id };

  const handleConfirm = async () => {
    try {
      await confirmReservation(actionArgs).unwrap();
      dispatch(showNotification({ message: 'Order confirmed. Enjoy the event!', severity: 'success' }));
    } catch {
      // Rendered below from confirmState.error.
    }
  };

  const handleCancel = async () => {
    try {
      await cancelReservation(actionArgs).unwrap();
      dispatch(
        showNotification({ message: 'Reservation cancelled. The tickets have been released.', severity: 'info' }),
      );
    } catch {
      // Rendered below from cancelState.error.
    }
  };

  return (
    <Stack spacing={3}>
      <Typography variant="h4" component="h1">
        Your reservation
      </Typography>

      <ReservationSummary reservation={reservation} status={status} />

      {status === 'held' && (
        <Paper sx={{ p: { xs: 2.5, md: 3 } }}>
          <Stack spacing={2}>
            <ExpiryCountdown
              expiresAt={reservation.expiresAt}
              onExpire={() => {
                setHoldLapsed(true);
                refetch();
              }}
            />
            {parsedActionError && (
              <Alert severity="error" role="alert">
                {parsedActionError.message}
              </Alert>
            )}
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <Button variant="contained" size="large" onClick={handleConfirm} disabled={busy}>
                {confirmState.isLoading ? 'Confirming…' : 'Confirm order'}
              </Button>
              <Button variant="outlined" color="error" size="large" onClick={handleCancel} disabled={busy}>
                {cancelState.isLoading ? 'Cancelling…' : 'Cancel reservation'}
              </Button>
            </Stack>
          </Stack>
        </Paper>
      )}

      {status === 'confirmed' &&
        (order ? (
          <OrderDetails order={order} />
        ) : (
          <Alert severity="success">Your order is confirmed. Order details will be available shortly.</Alert>
        ))}

      {status === 'expired' && (
        <Alert
          severity="warning"
          action={
            <Button component={RouterLink} to={eventLink} color="inherit" size="small">
              Back to event
            </Button>
          }
        >
          <AlertTitle>This hold has expired</AlertTitle>
          The tickets were released back to other buyers. You can start a new reservation from the event page.
        </Alert>
      )}

      {status === 'cancelled' && (
        <Alert
          severity="info"
          action={
            <Button component={RouterLink} to={eventLink} color="inherit" size="small">
              Back to event
            </Button>
          }
        >
          <AlertTitle>Reservation cancelled</AlertTitle>
          The tickets have been released.
        </Alert>
      )}
    </Stack>
  );
}
