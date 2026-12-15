import { combineReducers, configureStore } from '@reduxjs/toolkit';

import { ticketsApi } from '../api/ticketsApi';
import { notificationsReducer } from '../features/notifications/notificationsSlice';

const rootReducer = combineReducers({
  [ticketsApi.reducerPath]: ticketsApi.reducer,
  notifications: notificationsReducer,
});

export type RootState = ReturnType<typeof rootReducer>;

/** A factory rather than a singleton so every test can start from a clean store. */
export function setupStore(preloadedState?: Partial<RootState>) {
  return configureStore({
    reducer: rootReducer,
    preloadedState,
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(ticketsApi.middleware),
  });
}

export type AppStore = ReturnType<typeof setupStore>;
export type AppDispatch = AppStore['dispatch'];
