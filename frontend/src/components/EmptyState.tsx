import EventBusyOutlinedIcon from '@mui/icons-material/EventBusyOutlined';
import { Box, Typography } from '@mui/material';

interface EmptyStateProps {
  title: string;
  description?: string;
}

export function EmptyState({ title, description }: EmptyStateProps) {
  return (
    <Box sx={{ textAlign: 'center', py: 8, color: 'text.secondary' }}>
      <EventBusyOutlinedIcon sx={{ fontSize: 48, mb: 1 }} aria-hidden />
      <Typography variant="h6" component="p" color="text.primary">
        {title}
      </Typography>
      {description && <Typography>{description}</Typography>}
    </Box>
  );
}
