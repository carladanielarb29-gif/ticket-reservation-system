import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined';
import { Card, CardActionArea, CardContent, Chip, Stack, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';

import type { TicketEvent } from '../../api/types';
import { formatDateTime, pluralize } from '../../utils/format';

interface EventCardProps {
  event: TicketEvent;
}

export function EventCard({ event }: EventCardProps) {
  const soldOut = event.totalAvailable === 0;

  return (
    <Card component="article" aria-labelledby={`event-${event.id}-name`} sx={{ height: '100%' }}>
      <CardActionArea component={RouterLink} to={`/events/${event.id}`} sx={{ height: '100%', alignItems: 'stretch' }}>
        <CardContent sx={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Typography id={`event-${event.id}-name`} variant="h6" component="h2">
            {event.name}
          </Typography>

          <Stack spacing={0.75} sx={{ color: 'text.secondary', flexGrow: 1 }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <CalendarMonthOutlinedIcon fontSize="small" aria-hidden />
              <Typography variant="body2">{formatDateTime(event.startsAt)}</Typography>
            </Stack>
            <Stack direction="row" spacing={1} alignItems="center">
              <PlaceOutlinedIcon fontSize="small" aria-hidden />
              <Typography variant="body2">{event.location}</Typography>
            </Stack>
          </Stack>

          <Chip
            label={soldOut ? 'Sold out' : `${pluralize(event.totalAvailable, 'ticket')} available`}
            color={soldOut ? 'default' : 'success'}
            variant={soldOut ? 'filled' : 'outlined'}
            sx={{ alignSelf: 'flex-start' }}
          />
        </CardContent>
      </CardActionArea>
    </Card>
  );
}
