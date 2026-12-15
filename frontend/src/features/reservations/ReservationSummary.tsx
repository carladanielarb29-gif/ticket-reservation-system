import { Box, Divider, Paper, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';

import type { Reservation, ReservationStatus } from '../../api/types';
import { formatDateTime, formatPrice } from '../../utils/format';
import { ReservationStatusChip } from './ReservationStatusChip';

interface ReservationSummaryProps {
  reservation: Reservation;
  /** What to display, which can be ahead of the server (e.g. the local timer already ran out). */
  status: ReservationStatus;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '160px 1fr' }, gap: { xs: 0, sm: 2 }, py: 0.75 }}>
      <Typography component="dt" color="text.secondary">
        {label}
      </Typography>
      <Typography component="dd" sx={{ m: 0 }}>
        {children}
      </Typography>
    </Box>
  );
}

export function ReservationSummary({ reservation, status }: ReservationSummaryProps) {
  const { event, tier, customer, currency } = reservation;

  return (
    <Paper component="section" sx={{ p: { xs: 2.5, md: 3 } }} aria-label="Reservation summary">
      <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={2} sx={{ mb: 1 }}>
        <Typography variant="h5" component="h2">
          {event.name}
        </Typography>
        <ReservationStatusChip status={status} />
      </Stack>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        {formatDateTime(event.startsAt)} · {event.location}
      </Typography>

      <Divider sx={{ mb: 1 }} />

      <Box component="dl" sx={{ m: 0 }}>
        <Row label="Tier">{tier.name}</Row>
        <Row label="Quantity">{reservation.quantity}</Row>
        <Row label="Price per ticket">{formatPrice(reservation.unitPriceCents, currency)}</Row>
        <Row label="Total">
          <strong>{formatPrice(reservation.totalPriceCents, currency)}</strong>
        </Row>
        <Row label="Name">{customer.name}</Row>
        <Row label="Email">{customer.email}</Row>
        {(status === 'held' || status === 'expired') && (
          <Row label="Hold expires">{formatDateTime(reservation.expiresAt)}</Row>
        )}
      </Box>
    </Paper>
  );
}
