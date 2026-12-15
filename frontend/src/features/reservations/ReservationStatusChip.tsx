import { Chip, type ChipProps } from '@mui/material';

import type { ReservationStatus } from '../../api/types';

const STATUS_DISPLAY: Record<ReservationStatus, { label: string; color: ChipProps['color'] }> = {
  held: { label: 'On hold', color: 'warning' },
  confirmed: { label: 'Confirmed', color: 'success' },
  cancelled: { label: 'Cancelled', color: 'default' },
  expired: { label: 'Expired', color: 'error' },
};

export function ReservationStatusChip({ status }: { status: ReservationStatus }) {
  const { label, color } = STATUS_DISPLAY[status];
  return <Chip label={label} color={color} size="small" />;
}
