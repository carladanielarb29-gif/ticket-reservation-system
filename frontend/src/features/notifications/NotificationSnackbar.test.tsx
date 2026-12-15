import { act, screen, waitFor } from '@testing-library/react';

import { renderWithProviders } from '../../test/renderWithProviders';
import { NotificationSnackbar } from './NotificationSnackbar';
import { showNotification } from './notificationsSlice';

describe('NotificationSnackbar', () => {
  it('renders nothing when there is no notification', () => {
    renderWithProviders(<NotificationSnackbar />);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows the message from the store and dismisses it on close', async () => {
    const { store, user } = renderWithProviders(<NotificationSnackbar />);

    act(() => {
      store.dispatch(showNotification({ message: 'Order confirmed', severity: 'success' }));
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('Order confirmed');

    await user.click(screen.getByRole('button', { name: /close/i }));

    expect(store.getState().notifications.current).toBeNull();
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });
});
