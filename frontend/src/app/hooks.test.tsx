import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { Provider } from 'react-redux';

import { showNotification } from '../features/notifications/notificationsSlice';
import { useAppDispatch, useAppSelector } from './hooks';
import { setupStore } from './store';

describe('typed hooks', () => {
  it('dispatch and select against the app store', () => {
    const store = setupStore();
    const wrapper = ({ children }: { children: ReactNode }) => <Provider store={store}>{children}</Provider>;

    const { result } = renderHook(
      () => ({
        dispatch: useAppDispatch(),
        message: useAppSelector((state) => state.notifications.current?.message),
      }),
      { wrapper },
    );

    expect(result.current.message).toBeUndefined();
    act(() => {
      result.current.dispatch(showNotification({ message: 'Typed!' }));
    });
    expect(result.current.message).toBe('Typed!');
  });
});
