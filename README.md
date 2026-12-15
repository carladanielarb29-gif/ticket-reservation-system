# Ticket Reservation System

A proof of concept for reserving event tickets. Users browse events, pick a ticket tier, hold tickets for 10 minutes and confirm the order before the hold runs out. The system never sells more tickets than a tier's capacity, including under concurrent requests.

- **Backend:** Node.js, Express 5, TypeScript, PostgreSQL, MongoDB
- **Frontend:** React 18, TypeScript, Redux Toolkit (RTK Query), MUI, React Hook Form + zod, React Router
- **Infra:** Docker Compose

The reasoning behind each design choice is in **[DECISIONS.md](./DECISIONS.md)**.

## Screenshots

Captured from the app running with `docker compose up --build`. The browser was set to UTC, so the times match the seed data in the brief.

| | |
|---|---|
| **Events list** - cards in a responsive grid, with total availability per event<br>![Events list](docs/screenshots/01-events-list.png) | **Mobile layout**<br>![Events list on mobile](docs/screenshots/02-events-list-mobile.png) |
| **Event detail** - header and every tier with price and live availability<br>![Event detail](docs/screenshots/03-event-detail.png) | **Form validation** - quantity above availability, missing name, bad email<br>![Reserve form validation](docs/screenshots/04-reserve-form-validation.png) |
| **Valid reservation** - running total<br>![Reserve form filled](docs/screenshots/05-reserve-form-filled.png) | **Hold page** - summary, expiry time and live countdown, confirm and cancel<br>![Reservation on hold](docs/screenshots/06-reservation-held.png) |
| **Order confirmed** - order id and confirmed status<br>![Order confirmed](docs/screenshots/07-order-confirmed.png) | **Availability updated** - VIP went from 50 to 48 after the order<br>![Availability after order](docs/screenshots/08-availability-after-order.png) |
| **409 handled** - someone else took 18 seats while the form was open; the message shows and availability refreshes to 2<br>![Conflict 409](docs/screenshots/09-conflict-409.png) | **Cancelled** - tickets released<br>![Reservation cancelled](docs/screenshots/10-reservation-cancelled.png) |
| **Expired hold** - message and link back to the event<br>![Reservation expired](docs/screenshots/11-reservation-expired.png) | **Not found** - error state<br>![Event not found](docs/screenshots/12-event-not-found.png) |
| **Sold-out tier** - reserve button disabled<br>![Sold out tier](docs/screenshots/13-sold-out-tier.png) | |

### Running it and testing it

**`docker compose up`** - all five services up, `db-setup` applied the migrations and the seed, and the API is healthy. The `Maintenance run` line is the background job marking the hold from the "Expired hold" screenshot as expired.

![docker compose running](docs/screenshots/14-docker-compose-running.png)

**`npm test`** - 158 backend and 117 frontend unit tests

![Unit tests](docs/screenshots/15-unit-tests.png)

**Integration tests in Docker** - real PostgreSQL and MongoDB, including the concurrency test

![Integration tests](docs/screenshots/16-integration-tests.png)

---

## Requirements checklist

A point-by-point check of the brief against this repo.

### Tech stack
| Requirement | Status | Where |
|---|---|---|
| Node.js + Express + TypeScript | ✅ | `backend/` (Express 5, strict TS) |
| React + TypeScript | ✅ | `frontend/` (React 18, Vite) |
| PostgreSQL **and** MongoDB, storage choices documented | ✅ | Postgres: events, tiers, reservations. Mongo: orders. [DECISIONS §1](./DECISIONS.md#1-what-lives-in-postgresql-vs-mongodb) |
| Docker Compose, npm | ✅ | `docker-compose.yml` |

### Domain model
| Requirement | Status | Where |
|---|---|---|
| Event: name, date, location, description | ✅ | `events` table |
| Tier: fixed capacity and price, one or more per event | ✅ | `ticket_tiers` (`CHECK capacity >= 0`, FK to event) |
| Reservation: temporary hold, customer name and email, expires after **10 minutes** | ✅ | `reservations.expires_at = now() + 600s` |
| Held tickets unavailable to others while active | ✅ | counted in `active_holds` until `expires_at` |
| Expired holds detected and handled (our choice) | ✅ | lazy check on the DB clock plus a sweeper. [DECISIONS §4](./DECISIONS.md#4-reservation-expiry) |
| Order: what was bought, how much was paid, who bought it, **references its reservation** | ✅ | Mongo `orders` with `reservationId` (unique index) |

### API
| Requirement | Status |
|---|---|
| `GET /events`: name, date, location, description, tiers with name, price, capacity and **current availability** | ✅ |
| `available = capacity - confirmed_orders - active_holds` | ✅ one SQL aggregate, `utils/availability.ts` |
| `GET /events/:id`: same shape, `404` if missing | ✅ |
| `POST /reservations` validates: all fields required, event exists, tier belongs to event, positive integer quantity, valid email, quantity ≤ availability | ✅ |
| → `201` with id, tier and pricing, customer, status, expiry | ✅ |
| → `400` with field-level messages | ✅ `error.fields` |
| → `409` including current availability and requested quantity | ✅ `error.available`, `error.requested` |
| `POST /reservations/:id/confirm` → `200` order (id, reservation ref, event and tier, quantity, pricing, customer, status) | ✅ |
| → `404` missing, `410` expired, `409` already confirmed | ✅ |
| `DELETE /reservations/:id` → `200` with message, `404` missing, `409` confirmed or expired | ✅ |
| Never oversell | ✅ tier row lock, proven by a 40-request concurrency test |

### Frontend
| Requirement | Status |
|---|---|
| React Router: `/`, `/events/:id`, `/reservations/:id` | ✅ |
| Events list: responsive card grid; name, formatted date, location, total available; loading, error and empty states; click → detail | ✅ |
| Event detail: header; tiers with name, price, available; Reserve per tier collecting quantity, name, email | ✅ |
| Form validation (positive integer ≤ available, name required, valid email) with a library | ✅ React Hook Form + zod |
| Navigate to the reservation after success; handle 409 with a message and refreshed availability | ✅ screenshot 09 |
| Reservation page: event, tier, quantity, total, customer, status, **hold expiry time** | ✅ formatted time plus live countdown |
| Confirm (`POST …/confirm`) and Cancel (`DELETE`) buttons | ✅ |
| After confirming: order id and confirmed status | ✅ screenshot 07 |
| Expired hold: message and link back to the event | ✅ screenshot 11 |
| API errors displayed | ✅ |
| Redux Toolkit (RTK Query), typed hooks (`useAppDispatch`, `useAppSelector`) | ✅ `src/app/hooks.ts` |
| MUI, responsive layout | ✅ screenshot 02 |
| No `fetch` in components; all calls through the state layer | ✅ only `src/api/ticketsApi.ts` talks to the API |

### Seed data
| Requirement | Status |
|---|---|
| The 4 events and 9 tiers exactly as in the brief (names, UTC dates, locations, descriptions, prices, capacities) | ✅ `backend/src/db/seedData.ts` |
| Seed runs automatically with Docker Compose | ✅ `db-setup` service |

### Tests
| Requirement | Status |
|---|---|
| Every controller, service, repository, utility, component and Redux slice has a test file | ✅ only entry points, types and config constants have none |
| The 10 backend scenarios | ✅ unit **and** integration, see the table under [Tests](#tests) |
| The 6 frontend scenarios | ✅ see the table under [Tests](#tests) |
| Single command | ✅ `npm test` from the root |

### Deliverables
| Requirement | Status |
|---|---|
| `docker-compose up` starts Postgres, Mongo, backend (`:3000`) and frontend (`:5173`) | ✅ verified, see screenshot 14 |
| README: how to run, architecture, limitations | ✅ this file |
| DECISIONS.md: what, why, alternatives for each decision | ✅ [DECISIONS.md](./DECISIONS.md) |

---

## Running it

You only need Docker:

```bash
docker-compose up --build        # or: docker compose up --build
```

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| Backend API | http://localhost:3000 |
| PostgreSQL | `localhost:5432` (user/password/db: `tickets`) |
| MongoDB | `localhost:27017` |

On startup, a one-shot `db-setup` container runs migrations, creates the Mongo indexes and loads the seed data (4 events, 9 tiers). The API only starts once that step has finished. It's safe to run `up` again: the seed never overwrites or resets existing data.

To start again from an empty database:

```bash
docker-compose down -v && docker-compose up --build
```

### Running without Docker (local development)

You need Node 20+ and a running PostgreSQL and MongoDB (`docker-compose up -d postgres mongo` is the easiest way).

```bash
npm install                                  # installs backend and frontend too
npm --prefix backend run db:setup:dev        # migrations + seed
npm --prefix backend run dev                 # API on :3000
npm --prefix frontend run dev                # UI on :5173
```

---

## Tests

```bash
npm install     # once, from the repo root
npm test        # backend + frontend unit tests (no database needed)
```

Integration tests run the real API against real PostgreSQL and MongoDB, including a concurrency test that fires 40 simultaneous requests at a 20-seat tier:

```bash
docker-compose --profile test run --rm integration-tests
# or, with the databases from docker-compose running locally:
npm run test:integration
```

| | Suites | Tests |
|---|---|---|
| Backend unit (`backend/src/**/*.test.ts`) | 26 | 158 |
| Backend integration (`backend/tests/integration`) | 1 | 20 |
| Frontend (`frontend/src/**/*.test.tsx?`) | 25 | 117 |

### Code quality

```bash
npm run lint           # ESLint (typescript-eslint, react-hooks) on backend and frontend
npm run format:check   # Prettier
npm run typecheck      # tsc --noEmit on both packages
```

### Where the required scenarios are covered

| Scenario | Integration (real DBs) | Unit |
|---|---|---|
| 1. Creating a reservation decreases availability | `creating a reservation decreases tier availability` | `reservationService.test.ts` |
| 2. Cannot reserve more than available | `cannot reserve more tickets than are currently available`, concurrency test | `reservationService.test.ts`, `reservationController.test.ts` |
| 3. Confirming creates a permanent order | `confirming a reservation creates a permanent order` | `reservationService.test.ts` |
| 4. Confirming an expired reservation → 410 | `confirming an expired reservation returns 410` | `reservationService.test.ts`, `reservationController.test.ts` |
| 5. Confirming twice → 409 | `confirming an already-confirmed reservation returns 409` | `reservationService.test.ts` |
| 6. Cancelling releases tickets | `cancelling a reservation releases the tickets` | `reservationService.test.ts` |
| 7. Cancelling a confirmed reservation → 409 | `cancelling an already-confirmed reservation returns 409` | `reservationService.test.ts` |
| 8. Availability counts confirmed orders and active holds | `accounts for confirmed orders and active holds…` | `availability.test.ts`, `tierRepository.test.ts` |
| 9. Validation → 400 with field messages | `returns 400 with field-level messages` | `reservationSchemas.test.ts`, `reservationController.test.ts` |
| 10. Unknown event/tier → error | `returns 404 for an event/tier…` | `eventService.test.ts`, `reservationService.test.ts` |

| Frontend scenario | Test file |
|---|---|
| 1. Events list renders cards from store data | `EventsListPage.test.tsx` |
| 2. Event detail shows tiers with availability | `EventDetailPage.test.tsx` |
| 3. Reservation form validates required fields and email | `ReservationForm.test.tsx` |
| 4. Reservation page shows hold info and expiry | `ReservationPage.test.tsx`, `ExpiryCountdown.test.tsx` |
| 5. Confirm dispatches the mutation and shows the order | `ReservationPage.test.tsx` |
| 6. Error states render messages | `EventsListPage.test.tsx`, `EventDetailPage.test.tsx`, `ReservationPage.test.tsx`, `ErrorState.test.tsx` |

---

## Architecture

```
┌────────────┐   HTTP/JSON   ┌───────────────────────────────────────────┐
│  React SPA │ ────────────▶ │ Express API                                │
│ RTK Query  │               │ routes → controllers → services → repos    │
└────────────┘               └───────────────┬───────────────┬───────────┘
                                             │               │
                                  ┌──────────▼─────┐  ┌──────▼──────┐
                                  │  PostgreSQL     │  │  MongoDB    │
                                  │  events         │  │  orders     │
                                  │  ticket_tiers   │  │             │
                                  │  reservations   │  │             │
                                  └────────────────┘  └─────────────┘
```

**What goes where, in short:** everything that affects how many tickets are left (tiers, holds, which holds were sold) lives in **PostgreSQL**, so the capacity check and the insert happen in one locked transaction. The **order** is an immutable purchase snapshot (event, tier, price paid, customer), stored as a document in **MongoDB**. See [DECISIONS.md §1](./DECISIONS.md#1-what-lives-in-postgresql-vs-mongodb).

**Key mechanisms**

- **No overselling:** creating a hold locks the tier row (`SELECT … FOR UPDATE`), recomputes availability, then inserts, all in one transaction.
- **Availability:** `capacity − confirmed − active holds`, computed in SQL on every read. A hold stops counting the moment `expires_at` passes; no background job is needed for correctness.
- **Expiry:** decided by the database clock. A background sweeper only updates the stored status for tidiness.
- **Reservation → order across two databases:** write a `pending` order to Mongo → mark the reservation confirmed and commit in Postgres → flip the order to `confirmed`. Any half-finished state is repaired by the maintenance job. See [DECISIONS.md §5](./DECISIONS.md#5-from-temporary-reservation-to-permanent-order-across-two-databases).

### Project layout

```
backend/
  src/
    app.ts              Express app factory (takes services, so tests can inject mocks)
    container.ts        Wires repositories and services together
    index.ts            Process entry point: connect, listen, start maintenance job
    config.ts           Env vars with defaults
    controllers/        HTTP in/out only
    services/           Business rules and transaction boundaries
    repositories/       SQL (pg) and Mongo access
    db/                 Pool + transaction runner, migrations, seed
    validation/         zod schemas and field-error mapping
    middleware/         Error handler, 404
    views/              Response shapes (DB rows → API JSON)
    utils/              availability calculation, uuid check
    scripts/            setupDatabase (migrate + index + seed)
  tests/integration/    Real-database tests
frontend/
  src/
    api/                RTK Query API slice + response types
    app/                Store, typed hooks
    features/events/    Events list, event detail, reserve dialog and form
    features/reservations/  Reservation page, countdown, order details
    features/notifications/ Toast slice + snackbar
    components/         Layout, loading/error/empty states
    utils/              Formatting, API error parsing
    test/               MSW server, fixtures, render helper
```

---

## API

All errors look like `{ "error": { "code": "…", "message": "…", ...details } }`. Money is in integer cents.

### `GET /events`
All events with per-tier availability.

```json
[
  {
    "id": "3f1c2a9e-8b7d-4e21-9c55-1a2b3c4d5e01",
    "name": "Summer Music Festival",
    "startsAt": "2026-10-10T18:00:00.000Z",
    "location": "Central Park Amphitheater",
    "description": "Annual outdoor music festival featuring top artists across multiple stages.",
    "totalAvailable": 650,
    "tiers": [
      { "id": "0d6e1f2a-…-7b8c9d0e1a11", "name": "VIP", "priceCents": 15000, "capacity": 50, "available": 50 }
    ]
  }
]
```

### `GET /events/:id`
A single event in the same shape. `404` if it doesn't exist.

### `POST /reservations`
```json
{ "eventId": "…", "tierId": "…", "quantity": 2, "customerName": "Ada Lovelace", "customerEmail": "ada@example.com" }
```
- `201` with the reservation (`id`, `status: "held"`, `event`, `tier`, `quantity`, `unitPriceCents`, `totalPriceCents`, `currency`, `customer`, `expiresAt`) and a `Location` header
- `400` with `error.fields`, e.g. `{ "quantity": "quantity must be a positive integer" }`
- `404` if the event doesn't exist or the tier doesn't belong to it
- `409` `INSUFFICIENT_AVAILABILITY` with `available` and `requested`

### `GET /reservations/:id`
The reservation, plus its `order` once it's confirmed. Not in the brief; the reservation page uses it to load after a refresh. `404` if unknown.

### `POST /reservations/:id/confirm`
- `200` with the order (`id`, `reservationId`, `status: "confirmed"`, `event`, `tier`, `quantity`, prices, `customer`, `confirmedAt`)
- `404` unknown, `409` `RESERVATION_ALREADY_CONFIRMED` / `RESERVATION_CANCELLED`, `410` `RESERVATION_EXPIRED`

### `DELETE /reservations/:id`
- `200` with `{ "message": "Reservation cancelled. …", "reservation": { … "status": "cancelled" } }`
- `404` unknown, `409` if it's already confirmed, expired or cancelled

### Quick try with curl
```bash
curl localhost:3000/events/b9d03e47-5f2a-4c19-8e7b-3c4d5e6f7a03

curl -X POST localhost:3000/reservations -H 'Content-Type: application/json' -d '{
  "eventId": "b9d03e47-5f2a-4c19-8e7b-3c4d5e6f7a03",
  "tierId":  "0d6e1f2a-3b4c-4d5e-8f6a-7b8c9d0e1a31",
  "quantity": 2, "customerName": "Ada", "customerEmail": "ada@example.com"
}'

curl -X POST localhost:3000/reservations/<id>/confirm
```

---

## Configuration

| Variable | Default | Notes |
|---|---|---|
| `PORT` | `3000` | |
| `DATABASE_URL` | `postgres://tickets:tickets@localhost:5432/tickets` | |
| `MONGO_URL` | `mongodb://localhost:27017` | |
| `MONGO_DB_NAME` | `tickets` | |
| `HOLD_DURATION_SECONDS` | `600` | Set it to e.g. `30` to watch a hold expire during a demo |
| `SWEEP_INTERVAL_MS` | `30000` | Maintenance job interval |
| `CORS_ORIGINS` | `http://localhost:5173` | Comma-separated |
| `VITE_API_URL` (frontend, build time) | `http://localhost:3000` | |

---

## Known limitations

- **Seeded event dates are in the past** (Oct/Nov 2026). Reservations are still allowed, since the brief doesn't say otherwise and blocking them would make the demo data unusable. See DECISIONS.md §11.
- **No idempotency keys:** if a client times out and retries `POST /reservations`, it can create a second hold (the first one simply expires).
- **Availability on the event page updates when you act or refocus the tab**, not in real time (no polling or websockets, as allowed by the brief).
- **The countdown uses the browser clock.** The server is authoritative; the page refetches when the timer hits zero.
- **Integration tests aren't part of `npm test`**, because they need the databases. They run with the single Docker command above.
- No auth, payments, email or pagination, as scoped out by the brief.
