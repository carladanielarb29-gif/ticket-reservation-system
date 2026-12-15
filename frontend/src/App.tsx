import { Route, Routes } from 'react-router-dom';

import { AppLayout } from './components/AppLayout';
import { EventDetailPage } from './features/events/EventDetailPage';
import { EventsListPage } from './features/events/EventsListPage';
import { ReservationPage } from './features/reservations/ReservationPage';
import { NotFoundPage } from './pages/NotFoundPage';

export function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<EventsListPage />} />
        <Route path="events/:id" element={<EventDetailPage />} />
        <Route path="reservations/:id" element={<ReservationPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
