import {
  dismissNotification,
  notificationsReducer,
  selectCurrentNotification,
  showNotification,
} from './notificationsSlice';

describe('notificationsSlice', () => {
  it('starts empty', () => {
    expect(notificationsReducer(undefined, { type: '@@init' })).toEqual({ current: null });
  });

  it('shows a notification with a generated id and default severity', () => {
    const state = notificationsReducer(undefined, showNotification({ message: 'Hello' }));

    expect(state.current).toEqual({ id: expect.any(String), message: 'Hello', severity: 'info' });
  });

  it('gives identical messages different ids', () => {
    const a = showNotification({ message: 'Same' });
    const b = showNotification({ message: 'Same' });
    expect(a.payload.id).not.toBe(b.payload.id);
  });

  it('replaces the current notification', () => {
    let state = notificationsReducer(undefined, showNotification({ message: 'First' }));
    state = notificationsReducer(state, showNotification({ message: 'Second', severity: 'success' }));

    expect(state.current).toMatchObject({ message: 'Second', severity: 'success' });
  });

  it('dismisses the notification', () => {
    const shown = notificationsReducer(undefined, showNotification({ message: 'Hi' }));
    expect(notificationsReducer(shown, dismissNotification())).toEqual({ current: null });
  });

  it('selects the current notification', () => {
    const current = { id: '1', message: 'Hi', severity: 'info' as const };
    expect(selectCurrentNotification({ notifications: { current } })).toBe(current);
  });
});
