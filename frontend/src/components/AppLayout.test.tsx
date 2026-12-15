import { screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';

import { renderWithProviders } from '../test/renderWithProviders';
import { AppLayout } from './AppLayout';

describe('AppLayout', () => {
  it('renders the header with a home link and the routed page', () => {
    renderWithProviders(
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<p>Page content</p>} />
        </Route>
      </Routes>,
    );

    expect(screen.getByRole('link', { name: /ticket reservations/i })).toHaveAttribute('href', '/');
    expect(screen.getByRole('main')).toHaveTextContent('Page content');
  });
});
