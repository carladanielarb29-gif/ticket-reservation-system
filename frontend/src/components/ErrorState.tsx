import { Alert, AlertTitle, Box, Button } from '@mui/material';
import type { ReactNode } from 'react';

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  /** Extra action, e.g. a link back to the events list. */
  action?: ReactNode;
}

export function ErrorState({ title = 'Something went wrong', message, onRetry, action }: ErrorStateProps) {
  return (
    <Box sx={{ py: 4 }}>
      <Alert
        severity="error"
        action={
          onRetry ? (
            <Button color="inherit" size="small" onClick={onRetry}>
              Try again
            </Button>
          ) : undefined
        }
      >
        <AlertTitle>{title}</AlertTitle>
        {message}
      </Alert>
      {action && <Box sx={{ mt: 2 }}>{action}</Box>}
    </Box>
  );
}
