import { Alert, Snackbar } from '@mui/material';

import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { dismissNotification, selectCurrentNotification } from './notificationsSlice';

export function NotificationSnackbar() {
  const notification = useAppSelector(selectCurrentNotification);
  const dispatch = useAppDispatch();
  const close = () => dispatch(dismissNotification());

  return (
    <Snackbar
      key={notification?.id}
      open={notification !== null}
      autoHideDuration={5000}
      onClose={(_event, reason) => {
        // Clicking elsewhere on the page shouldn't swallow the message.
        if (reason !== 'clickaway') close();
      }}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
    >
      {notification ? (
        <Alert severity={notification.severity} onClose={close} variant="filled" sx={{ width: '100%' }}>
          {notification.message}
        </Alert>
      ) : undefined}
    </Snackbar>
  );
}
