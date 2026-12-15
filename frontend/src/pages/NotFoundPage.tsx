import { Button, Stack, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <Stack spacing={2} alignItems="flex-start" sx={{ py: 6 }}>
      <Typography variant="h4" component="h1">
        Page not found
      </Typography>
      <Typography color="text.secondary">The page you're looking for doesn't exist.</Typography>
      <Button component={RouterLink} to="/" variant="contained">
        Browse events
      </Button>
    </Stack>
  );
}
