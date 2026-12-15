import { Alert, Dialog, DialogContent, DialogTitle, Typography } from '@mui/material';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { useCreateReservationMutation } from '../../api/ticketsApi';
import type { Tier } from '../../api/types';
import { parseApiError } from '../../utils/apiError';
import { formatPrice } from '../../utils/format';
import { ReservationForm, type ReservationFormHelpers } from './ReservationForm';
import type { ReservationFormValues } from './reservationFormSchema';

interface ReservationDialogProps {
  eventId: string;
  tier: Tier | null;
  onClose: () => void;
}

export function ReservationDialog({ eventId, tier, onClose }: ReservationDialogProps) {
  const navigate = useNavigate();
  const [createReservation, { isLoading }] = useCreateReservationMutation();
  const [serverError, setServerError] = useState<string | null>(null);

  if (!tier) return null;

  const handleSubmit = async (values: ReservationFormValues, { setFieldError }: ReservationFormHelpers) => {
    setServerError(null);
    try {
      const reservation = await createReservation({ eventId, tierId: tier.id, ...values }).unwrap();
      navigate(`/reservations/${reservation.id}`);
    } catch (err) {
      const error = parseApiError(err);

      if (error.status === 409) {
        // The mutation already invalidated this event, so the tier list (and this
        // form's max quantity) refresh on their own while the message is shown.
        const { available, requested } = error.details;
        setServerError(
          typeof available === 'number' && typeof requested === 'number'
            ? `Not enough tickets left: you asked for ${requested}, but only ${available} are available now. Availability has been refreshed.`
            : error.message,
        );
        return;
      }

      if (error.status === 400 && Object.keys(error.fields).length > 0) {
        Object.entries(error.fields).forEach(([field, message]) => setFieldError(field, message));
      }
      setServerError(error.message);
    }
  };

  return (
    <Dialog
      open
      onClose={isLoading ? undefined : onClose}
      fullWidth
      maxWidth="xs"
      aria-labelledby="reserve-dialog-title"
    >
      <DialogTitle id="reserve-dialog-title">Reserve {tier.name}</DialogTitle>
      <DialogContent>
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          {formatPrice(tier.priceCents)} per ticket. Your tickets are held for 10 minutes while you confirm.
        </Typography>
        {serverError && (
          <Alert severity="warning" sx={{ mb: 2 }} role="alert">
            {serverError}
          </Alert>
        )}
        <ReservationForm
          maxQuantity={tier.available}
          unitPriceCents={tier.priceCents}
          submitting={isLoading}
          onSubmit={handleSubmit}
          onCancel={onClose}
        />
      </DialogContent>
    </Dialog>
  );
}
