import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined';
import { AppBar, Box, Container, Link, Toolbar } from '@mui/material';
import { Outlet, Link as RouterLink } from 'react-router-dom';

import { NotificationSnackbar } from '../features/notifications/NotificationSnackbar';

export function AppLayout() {
  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      <AppBar position="sticky" color="primary" elevation={0}>
        <Toolbar>
          <Link
            component={RouterLink}
            to="/"
            color="inherit"
            underline="none"
            variant="h6"
            sx={{ display: 'flex', alignItems: 'center', gap: 1, fontWeight: 700 }}
          >
            <ConfirmationNumberOutlinedIcon aria-hidden />
            Ticket Reservations
          </Link>
        </Toolbar>
      </AppBar>

      <Container component="main" maxWidth="lg" sx={{ py: { xs: 3, md: 5 } }}>
        <Outlet />
      </Container>

      <NotificationSnackbar />
    </Box>
  );
}
