import { showNotification } from '../features/notifications/notificationsSlice';
import { setupStore } from './store';

describe('setupStore', () => {
  it('combines the API cache and the notifications slice', () => {
    const state = setupStore().getState();

    expect(state).toHaveProperty('ticketsApi');
    expect(state.notifications).toEqual({ current: null });
  });

  it('accepts preloaded state', () => {
    const current = { id: 'n1', message: 'Hi', severity: 'info' as const };
    const store = setupStore({ notifications: { current } });

    expect(store.getState().notifications.current).toEqual(current);
  });

  it('creates independent stores', () => {
    const a = setupStore();
    const b = setupStore();

    a.dispatch(showNotification({ message: 'only in a' }));

    expect(b.getState().notifications.current).toBeNull();
  });
});
