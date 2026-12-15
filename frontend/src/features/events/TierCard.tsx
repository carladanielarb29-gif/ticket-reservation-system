import { Button, Card, CardContent, Chip, Stack, Typography } from '@mui/material';

import type { Tier } from '../../api/types';
import { formatPrice } from '../../utils/format';

interface TierCardProps {
  tier: Tier;
  onReserve: (tier: Tier) => void;
}

export function TierCard({ tier, onReserve }: TierCardProps) {
  const soldOut = tier.available === 0;
  const titleId = `tier-${tier.id}-name`;

  return (
    <Card component="article" aria-labelledby={titleId}>
      <CardContent>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={2}
          justifyContent="space-between"
          alignItems={{ xs: 'stretch', sm: 'center' }}
        >
          <Stack spacing={0.5}>
            <Typography id={titleId} variant="h6" component="h3">
              {tier.name}
            </Typography>
            <Typography variant="h5" component="p" color="primary">
              {formatPrice(tier.priceCents)}
            </Typography>
          </Stack>

          <Stack direction="row" spacing={2} alignItems="center" justifyContent="space-between">
            {soldOut ? (
              <Chip label="Sold out" />
            ) : (
              <Typography color="text.secondary">
                <strong>{tier.available}</strong> of {tier.capacity} available
              </Typography>
            )}
            <Button
              variant="contained"
              disabled={soldOut}
              onClick={() => onReserve(tier)}
              aria-label={`Reserve ${tier.name}`}
            >
              Reserve
            </Button>
          </Stack>
        </Stack>
      </CardContent>
    </Card>
  );
}
