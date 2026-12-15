# Technical decisions

This document explains the main calls I made while building the ticket reservation system: what I chose, why, and what I considered instead. Where a decision has a known weakness, I say so.

The one thing everything else is organised around: **the system must never sell more tickets than a tier's capacity, and availability must always be correct.** Most of the decisions below fall out of that.

---

## 1. What lives in PostgreSQL vs MongoDB

**Decision**

| PostgreSQL | MongoDB |
|---|---|
| `events`, `ticket_tiers`, `reservations` | `orders` |

Everything that takes part in the inventory invariant (capacity, holds and which holds became sales) lives in Postgres. The order is a write-once purchase record (what was bought, at what price, by whom), and it lives in Mongo as a self-contained document.

**Why**

- Preventing oversell needs a *check-then-write* that is atomic with respect to other buyers. That means row locks and transactions over capacity and holds, and Postgres does both well. If capacity were in one database and the things that consume it were in another, no single transaction could protect the invariant.
- An order is a snapshot. Once it's written it should never change, even if the event is renamed or the tier is repriced later. A denormalised document (`event`, `tier`, `customer`, prices) holds that snapshot naturally and is read back in one lookup with no joins. That's the shape of data a document store is good at, and it would also suit an "order history" or receipt view later.
- The relational side gets real constraints: foreign keys (a tier belongs to an event), `CHECK (quantity > 0)`, `CHECK (capacity >= 0)`, and `CHECK ((status = 'confirmed') = (order_id IS NOT NULL))`. That last one makes "a confirmed reservation without an order id" impossible to store.

**How `confirmed_orders` is counted**

The spec defines `available = capacity - confirmed_orders - active_holds`. I compute `confirmed_orders` from the reservations that have `status = 'confirmed'` in Postgres, not by counting documents in Mongo. Each order has exactly one reservation and the quantity is copied, so the number is the same. The difference is that it's read in the **same query and the same transaction** as the holds. Counting across two databases on every availability check would give a number that isn't consistent with any single moment.

**Alternatives considered**

- **Everything in Postgres, Mongo for something peripheral (audit log, event descriptions).** This would be the simplest option for correctness, but it makes Mongo decorative. Putting the order (the permanent artefact the spec asks for) in Mongo forces the cross-database flow to be handled properly (see §5) instead of avoided.
- **Events in Mongo, inventory in Postgres.** Event descriptions are a reasonable document-store fit, but then "tier must belong to event" becomes a check across databases with no foreign key, and `GET /events` would need two round trips to two stores for every request. For four events with a fixed schema, I didn't think it was worth it.
- **Reservations in Mongo with TTL indexes for expiry.** A TTL index *deletes* documents roughly once a minute, at no precise time. That is neither precise expiry nor an audit trail, and it puts holds in a different database from capacity, which breaks the atomic check.

---

## 2. Preventing overselling

**Decision:** Creating a hold runs in one transaction that **locks the tier row (`SELECT … FOR UPDATE`)**, then computes availability, then inserts the reservation.

```
BEGIN
  SELECT … FROM ticket_tiers WHERE id = $tier AND event_id = $event FOR UPDATE   -- serialises buyers of this tier
  SELECT capacity, SUM(confirmed), SUM(active holds) …                           -- now a stable read
  INSERT INTO reservations …                                                      -- only if quantity <= available
COMMIT
```

**Why:** Two concurrent requests for the last seat both have to take the lock, so the second one waits and then reads availability *after* the first one has committed. The lock is per tier, so buyers of VIP never wait on buyers of General Admission.

**Proof, not just reasoning:** the integration suite fires 40 concurrent single-ticket requests at a tier with 20 seats and asserts that exactly 20 succeed and 20 get `409`. As a sanity check I removed the `FOR UPDATE` and ran it again: **23 tickets were sold for 20 seats**. With the lock it holds every time.

**Alternatives considered**

- **`SERIALIZABLE` isolation.** It's correct, but losing transactions fail with serialization errors that need a retry loop around them, and under contention for a popular tier you get a storm of retries. An explicit lock just makes them wait in line, which is simpler to reason about and to explain.
- **A counter column (`tiers.reserved`) with `UPDATE … SET reserved = reserved + $n WHERE reserved + $n <= capacity`.** That's a single atomic statement and very fast. The cost is a second source of truth that has to be decremented on cancel and, critically, *on expiry*, which brings back the need for a reliable background job. Drift between the counter and the actual rows is a classic source of bugs. I'd move to this (or a hybrid) if the aggregate in §3 became a bottleneck.
- **Advisory locks (`pg_advisory_xact_lock(hash(tier_id))`).** Equivalent in effect, but less obvious to a reader than locking the row that actually holds the capacity.
- **Application-level mutex.** It only works on a single process, so it breaks the moment you run two API instances.

---

## 3. Computing availability

**Decision:** availability is **computed on every read** with one aggregate query:

```sql
SELECT t.*,
       COALESCE(SUM(r.quantity) FILTER (WHERE r.status = 'confirmed'), 0)                          AS confirmed_quantity,
       COALESCE(SUM(r.quantity) FILTER (WHERE r.status = 'held' AND r.expires_at > now()), 0)      AS held_quantity
  FROM ticket_tiers t
  LEFT JOIN reservations r ON r.tier_id = t.id AND r.status IN ('held', 'confirmed')
 GROUP BY t.id
```

The subtraction itself is a small pure function (`calculateAvailable`), so it's unit-tested on its own.

**Why**

- There's no stored counter that can drift. The number is derived from the rows that define it.
- `expires_at > now()` means a hold stops counting **the instant it expires**, whether or not any background job has run (see §4).
- A partial index on `reservations (tier_id, status, expires_at) WHERE status IN ('held','confirmed')` keeps the scan limited to rows that actually consume tickets.

**Trade-off:** the aggregate grows with the number of live reservations per tier. For a PoC (and honestly for most venues) that's fine. At very high volume I'd keep the aggregate as the source of truth and add a cached counter for display, or move to the counter approach from §2.

---

## 4. Reservation expiry

**Decision:** expiry is **evaluated lazily, using the database clock**, and a background job tidies up afterwards.

- `expires_at` is set by Postgres: `now() + interval '600 seconds'`.
- Availability, confirm and cancel all compare against `now()` in SQL. Reads report a lapsed hold as `expired` even if its stored status is still `held` (a `CASE` in the select).
- A `MaintenanceService` runs every 30 s and runs `UPDATE … SET status = 'expired' WHERE status = 'held' AND expires_at <= now()`. This is **housekeeping only**: if it stopped running, the system would still be correct and only the stored status column would lag behind.

**Why**

- Correctness doesn't depend on a timer firing on time, which is the weak spot of most "expire with a cron job" designs.
- One clock. If the API servers' clocks disagree with each other (or with the DB), it doesn't matter, because every expiry decision is made by Postgres.

**Edge cases handled**

- Confirming at T+10:00.001 → `410 Gone`. `markConfirmed` also re-checks `expires_at > now()` in its `WHERE`, so it's guarded twice.
- Cancelling an expired hold → `409` (there's nothing left to release).
- The frontend countdown uses the browser clock, so it's only a guide. When it reaches zero the page refetches and shows what the server says.

**Alternatives considered:** a cron job as the source of truth (correct only as often as it runs); Redis keys with TTL (another moving part, and it puts the holds outside the transaction that checks capacity); Mongo TTL indexes (see §1).

---

## 5. From temporary reservation to permanent order, across two databases

This is the step where the two databases have to agree, and there's no distributed transaction to lean on.

**Decision:** Postgres is the source of truth for *"was this sold"*, and the Mongo write is made idempotent and recoverable.

```
1. BEGIN (Postgres); SELECT reservation … FOR UPDATE      ← lock this reservation
2. check it is an active hold                               → 404 / 409 / 410 otherwise
3. Mongo: upsert order {reservationId, status: 'pending'}   ← unique index on reservationId
4. Postgres: UPDATE reservation SET status='confirmed', order_id=…; COMMIT
5. Mongo: set order status 'confirmed'
```

**What happens when each step fails**

| Failure | Result | Recovery |
|---|---|---|
| Mongo down at step 3 | Postgres rolls back, the hold is untouched, the client gets 500 | The client retries; nothing to clean up |
| Postgres fails at step 4 (after Mongo wrote) | Rollback, hold still `held`; a **pending** order is left in Mongo | A retry *reuses* the same pending doc (upsert keyed on `reservationId`); otherwise the maintenance job deletes it after a grace period |
| Mongo fails at step 5 | The sale **is** final (Postgres committed); the order doc says `pending` | The API still returns the order as confirmed. `GET /reservations/:id` and the maintenance job both repair the status |
| Two confirms race | The row lock serialises them; the second sees `confirmed` → `409` | The integration test asserts exactly one 200 and one order doc |

The maintenance job **locks the reservation row** before deciding whether to confirm or delete a pending order. That way it can't misread a confirmation that is in the middle of steps 3–4.

**Why this order (Mongo pending → Postgres commit → Mongo confirm):** if the order document were written *after* the Postgres commit, a crash in between would leave a sold reservation with no order at all, with nothing to rebuild it from. Writing it first as `pending` means the worst case is an extra document that the reconciler knows how to handle.

**Alternatives considered**

- **Two-phase commit / XA.** Postgres supports `PREPARE TRANSACTION` but MongoDB doesn't take part in XA, so this isn't actually available.
- **Transactional outbox** (write an `order_to_create` row in the same Postgres transaction and have a worker copy it to Mongo). This is the most robust option and what I'd use in production, because nothing ever writes to Mongo outside a retryable worker. The cost is that the order isn't in Mongo yet when the HTTP response goes out, so `POST /confirm` couldn't return the stored order synchronously without polling. For this scope, the pending/confirm approach gives the same safety guarantees with a simpler request flow.
- **Mongo first, then Postgres, with no pending state.** A failed Postgres commit would leave a "confirmed" order for something that was never sold. That's the worst kind of inconsistency.

---

## 6. API design

- **Status codes follow the spec:** `201` with a `Location` header for new holds, `400` for validation, `404` for unknown resources, `409` for conflicts (not enough tickets, already confirmed, cancelling a non-active hold), `410` for confirming an expired hold, and `413` for oversized bodies.
- **One error shape everywhere:** `{ "error": { "code": "MACHINE_CODE", "message": "Human text", ...details } }`. Validation errors add `fields: { field: message }`. The availability `409` adds `available` and `requested`. Unknown errors become a generic 500. Stack traces and SQL are never sent to the client.
- **Unknown event/tier in the request body → `404`, with a field hint.** The spec lists "event must exist" among the validation rules, so `400` was a reasonable reading too. I went with `404` because the request is well-formed and the *referenced resource* doesn't exist. I still include `fields: { eventId: "Event does not exist" }`, so a form can highlight the right input either way. A *malformed* id (not a UUID) is a `400`.
- **Malformed ids in the URL → `404`**, checked before any query. "Not a UUID" and "no such UUID" mean the same thing to a client, and it avoids a Postgres cast error turning into a 500.
- **Extra endpoint: `GET /reservations/:id`.** It isn't in the spec, but the reservation page has to survive a browser refresh. It returns the reservation and, once confirmed, its order.
- **Money is integer cents** (`priceCents`, `totalPriceCents`) plus a `currency` field. Floating-point money is a bug waiting to happen, and the frontend formats with `Intl.NumberFormat`.
- **The price is snapshotted onto the hold** (`unit_price_cents`). If a tier's price changes while someone is holding tickets, they pay what they were quoted.
- **IDs are UUIDs** (Postgres `gen_random_uuid()` for rows, `crypto.randomUUID()` for orders). They aren't guessable and they're safe to generate in either database.

---

## 7. Backend structure

```
routes → controllers → services → repositories → (pg | mongo)
```

- **Controllers** only handle HTTP: parse/validate input (zod), call a service, and pick a status code.
- **Services** hold the business rules and decide where the transaction boundaries are.
- **Repositories** are just SQL or Mongo calls. Each method takes a `Queryable` (the pool *or* a transaction client) as its first argument. That small detail lets the service decide "these three calls are one transaction" without repositories knowing about transactions, and in tests the "transaction" is a plain fake.
- **Manual dependency injection** in `container.ts`. With about a dozen objects, a DI framework would add more concepts than it removes. `createApp(services)` takes already-built services, which is why HTTP tests run against mocks with no database.
- **Raw SQL with `pg`, no ORM.** The correctness-critical parts are a `FOR UPDATE`, a `FILTER` aggregate and a `CASE` on status. I wanted those visible and reviewable as written rather than generated by an ORM. Columns are aliased to camelCase in SQL, so rows map straight onto TypeScript types.
- **Migrations** are a tiny runner with a `schema_migrations` table, executed in one transaction under an advisory lock (so two containers booting at once don't collide). A migration tool would be the next step once there are more than a handful.
- **Validation with zod at the edge**, with no type coercion (`"2"` as a quantity is rejected). A client sending strings is a bug I'd rather surface.

---

## 8. Frontend state management

**Decision:** **RTK Query** for all server data, plus one small slice (`notifications`) for UI feedback that has to outlive a component.

- Every request goes through `ticketsApi`. Components never call `fetch`; they use the generated hooks.
- **Freshness comes from tag invalidation.** Creating, confirming or cancelling a reservation invalidates `Event:<id>` and `Event:LIST`, so availability refetches by itself.
- **`createReservation` invalidates on failure too.** A `409` means our availability numbers are stale. Invalidating on error refreshes the tier list *and* the form's max quantity while the "not enough tickets" message is on screen. This is how the "show a message and refresh availability" requirement is met without any manual refetch code.
- **The reservation page keeps only one piece of local state:** whether the countdown has run out (so the UI reacts immediately, before the refetch lands). Everything else is derived from the query and mutation results.

**Alternatives considered:** `createAsyncThunk` with hand-written slices would mean re-implementing loading/error flags, caching and refetching for every endpoint, which RTK Query already does. Plain React Query isn't allowed (Redux Toolkit is required) and would duplicate the store.

---

## 9. Forms

- **React Hook Form + zod**, with a schema built per tier: `buildReservationFormSchema(available)`. The quantity max follows live availability, so after a 409 refresh the form immediately says "Only 1 ticket available".
- Server field errors (`400` with `fields`) are mapped back onto the matching inputs.
- The client rules mirror the server's, but the server is the authority. Availability can change between rendering the form and submitting it.

---

## 10. Testing strategy

- **Unit tests (`npm test`)**: every backend module (controllers via supertest with mocked services, services with mocked repositories, repositories against a fake `Queryable` / Mongo collection to assert the SQL and filters) and every frontend component, slice, hook and utility.
- **Frontend tests use MSW** to mock at the network boundary rather than mocking RTK Query hooks. That means components, the store and the API slice are exercised together, the way they run in the browser.
- **Integration tests (`npm run test:integration`)** run the real HTTP stack against real Postgres and Mongo. Unit tests can only prove we *send* `FOR UPDATE`; these prove it *works*: concurrency, expiry using the database clock, the reconciler, and every required scenario end to end.
- Integration tests are kept out of `npm test` on purpose, so the default command needs nothing but Node. They run with one Docker command (see README).

---

## 11. Smaller decisions

- **Seeded events are in the past** (Oct/Nov 2026). The spec doesn't say whether reservations for past events should be blocked, and blocking them would make the seeded data unusable, so the API allows it. Adding a `starts_at > now()` check in `createReservation` is a one-line change.
- **One currency (USD)**, stored per order so it can be extended later.
- **Docker:** a one-shot `db-setup` service runs migrations, indexes and the seed before the API starts (`service_completed_successfully`). The seed uses fixed UUIDs and `ON CONFLICT DO NOTHING`, so `docker compose up` is safe to repeat and never resets data.
- **The frontend is served with `vite preview`** (a production build with SPA fallback). For a real deployment I'd serve the static build from nginx or a CDN.

## 12. What I'd do next

- Transactional outbox for order creation (see §5).
- Idempotency keys on `POST /reservations` and `POST /confirm`, so a client retry after a network timeout can't create a duplicate hold.
- A per-customer cap on tickets per tier, and rate limiting.
- Structured logging with request ids; metrics on holds created, expired and confirmed.
- Polling or server-sent events on the event page, so availability updates while the user is looking at it.
