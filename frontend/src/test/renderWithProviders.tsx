import { ThemeProvider } from '@mui/material';
import { render, type RenderOptions } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

import { routerFuture } from '../app/routerFuture';
import { setupStore, type AppStore } from '../app/store';
import { theme } from '../theme';

interface ProviderOptions extends Omit<RenderOptions, 'wrapper'> {
  /** Initial URL. */
  route?: string;
  /** Route pattern to mount `ui` under, so useParams works, e.g. "/events/:id". */
  path?: string;
  store?: AppStore;
}

/** Renders the current pathname, so tests can assert where a navigation went. */
function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
}

export function renderWithProviders(
  ui: ReactElement,
  { route = '/', path, store = setupStore(), ...options }: ProviderOptions = {},
) {
  const user = userEvent.setup();
  const content = path ? (
    <Routes>
      <Route path={path} element={ui} />
      <Route path="*" element={<LocationProbe />} />
    </Routes>
  ) : (
    ui
  );

  const result = render(
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <MemoryRouter initialEntries={[route]} future={routerFuture}>
          {content}
        </MemoryRouter>
      </ThemeProvider>
    </Provider>,
    options,
  );

  return { ...result, store, user };
}
