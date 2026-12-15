import { createSlice, nanoid, type PayloadAction } from '@reduxjs/toolkit';

export type NotificationSeverity = 'success' | 'info' | 'warning' | 'error';

export interface Notification {
  id: string;
  message: string;
  severity: NotificationSeverity;
}

export interface NotificationsState {
  current: Notification | null;
}

const initialState: NotificationsState = { current: null };

/**
 * App-wide toast messages ("Order confirmed", "Reservation cancelled").
 * Server data lives in RTK Query; this slice only holds UI feedback that has
 * to outlive the component that triggered it.
 */
const notificationsSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    showNotification: {
      reducer(state, action: PayloadAction<Notification>) {
        state.current = action.payload;
      },
      // The id lets the snackbar tell two identical messages apart.
      prepare(payload: { message: string; severity?: NotificationSeverity }) {
        return { payload: { id: nanoid(), message: payload.message, severity: payload.severity ?? 'info' } };
      },
    },
    dismissNotification(state) {
      state.current = null;
    },
  },
});

export const { showNotification, dismissNotification } = notificationsSlice.actions;
export const notificationsReducer = notificationsSlice.reducer;

export const selectCurrentNotification = (state: { notifications: NotificationsState }) => state.notifications.current;
