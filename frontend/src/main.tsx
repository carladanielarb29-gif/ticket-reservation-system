import { CssBaseline, ThemeProvider } from '@mui/material';
import { setupListeners } from '@reduxjs/toolkit/query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';

import { App } from './App';
import { routerFuture } from './app/routerFuture';
import { setupStore } from './app/store';
import { theme } from './theme';

const store = setupStore();
// Refetch on window focus / reconnect, so availability isn't stale after switching tabs.
setupListeners(store.dispatch);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <BrowserRouter future={routerFuture}>
          <App />
        </BrowserRouter>
      </ThemeProvider>
    </Provider>
  </StrictMode>,
);
