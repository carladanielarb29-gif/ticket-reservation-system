import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import { Alert, AlertTitle, Box, Chip, Stack, Typography } from '@mui/material';

import type { Order } from '../../api/types';
import { formatDateTime, formatPrice } from '../../utils/format';

interface OrderDetailsProps {
  order: Order;
}

export function OrderDetails({ order }: OrderDetailsProps) {
  return (
    <Alert severity="success" icon={<CheckCircleOutlineIcon />} aria-label="Order details">
      <AlertTitle>Your order is confirmed</AlertTitle>
      <Stack spacing={0.75}>
        <Box>
          Order ID:{' '}
          <Typography component="span" sx={{ fontFamily: 'monospace', wordBreak: 'break-all' }}>
            {order.id}
          </Typography>
        </Box>
        <Box>
          Status:{' '}
          <Chip label={order.status === 'confirmed' ? 'Confirmed' : 'Processing'} color="success" size="small" />
        </Box>
        <Box>
          {order.quantity} × {order.tier.name} for {order.event.name} -{' '}
          <strong>{formatPrice(order.totalPriceCents, order.currency)}</strong>
        </Box>
        {order.confirmedAt && <Box>Confirmed on {formatDateTime(order.confirmedAt)}</Box>}
      </Stack>
    </Alert>
  );
}
