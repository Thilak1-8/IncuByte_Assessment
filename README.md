# Gather — Event Ticket Booking

A full-stack event ticket booking application built for the Incubyte TDD Kata. Guests can discover and search upcoming events, create an account, book tickets, and manage cancellations. Admins can create, edit, and remove events and add seat inventory.

## Stack

- **API:** Node.js, Express, Mongoose, JWT
- **Web:** React, Vite, Tailwind CSS
- **Database:** MongoDB
- **Tests:** Vitest, Supertest, and a single-node MongoDB replica set for isolated API tests

## Features

- Registration and login with hashed passwords and expiring bearer tokens.
- Environment-seeded administrator; public registration always creates a regular user.
- Public upcoming-event listing and search across event name, venue, category, dates, and price.
- Admin-only event creation, editing, deletion, and seat additions.
- Atomic inventory changes and transaction-backed booking/cancellation.
- Booking records retain the ticket price at the time of booking.
- Users can only cancel their own confirmed bookings, and only before the event starts.
- Responsive React SPA with event discovery, filters, account forms, bookings, and admin tools.

Prices are represented as numbers in the API and displayed as Indian rupees (INR) in the sample UI; no payment processing is included in the assessment.

## Prerequisites

- Node.js 20 or newer and npm.
- MongoDB configured as a replica set. Booking and cancellation update inventory and booking state in a MongoDB transaction. MongoDB Atlas clusters are replica sets; for a local MongoDB installation, start `mongod` with `--replSet rs0`, then run `mongosh --eval "rs.initiate()"` once.

## Run locally

1. Start the MongoDB replica set and confirm it is available.
2. Configure and start the API:

   ```powershell
   cd backend
   Copy-Item .env.example .env
   ```

   Edit `backend/.env`. Generate a strong JWT secret with Node.js using `node -p "require('node:crypto').randomBytes(64).toString('hex')"` and put the result in `JWT_SECRET` (128 hexadecimal characters, 64 cryptographically random bytes). The server requires at least 32 characters. Keep `.env` local and never commit real credentials; `.env.example` contains placeholders. Set a strong `ADMIN_PASSWORD` of at least 12 characters. `ADMIN_EMAIL` and `ADMIN_PASSWORD` seed/promote the initial administrator; both must be set together. If Node's default DNS resolver cannot look up MongoDB Atlas SRV records on your network, set `DNS_SERVERS` in `.env` to a reachable DNS server address (comma-separated for multiple servers). Then:

   ```powershell
   npm install
   npm run dev
   ```

   The API listens on `http://localhost:4000`. `GET /api/health` is a simple health check.

3. In a separate terminal, configure and start the web app:

   ```powershell
   cd frontend
   Copy-Item .env.example .env
   npm install
   npm run dev
   ```

   Open the Vite URL shown in the terminal (normally `http://localhost:5173`).

## API overview

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Register a regular user |
| POST | `/api/auth/login` | Public | Log in and receive a JWT |
| GET | `/api/events` | Public | List upcoming events |
| GET | `/api/events/search` | Public | Filter upcoming events |
| POST | `/api/events` | Admin | Create an event |
| PUT | `/api/events/:id` | Admin | Replace event details |
| DELETE | `/api/events/:id` | Admin | Delete an event |
| POST | `/api/events/:id/book` | Signed in | Book tickets |
| POST | `/api/events/:id/add-seats` | Admin | Increase available seats |
| GET | `/api/bookings/me` | Signed in | List the signed-in user's bookings |
| POST | `/api/bookings/:id/cancel` | Booking owner | Cancel a booking before the event |

Send protected requests with `Authorization: Bearer <token>`. Search accepts `q`, `name`, `venue`, `category`, `dateFrom`, `dateTo`, `minPrice`, and `maxPrice` query parameters. Booking JSON is `{ "tickets": 2 }`; adding inventory JSON is `{ "seats": 50 }`.

## Tests

Run the backend unit and API integration suite:

```powershell
cd backend
npm test
```

The API tests start a disposable MongoDB replica set using `mongodb-memory-server`; production uses the configured persistent MongoDB connection. Build the production frontend with:

```powershell
cd frontend
npm run build
```

### Test report

Latest verified backend run: **25 tests passed** (8 booking-rule tests and 17 API integration tests). Coverage: **83.25% statements**, **88.78% lines**, **75.14% branches**, and **90% functions**. Latest verified frontend production build: **successful**. Re-run both commands above after any changes before submitting.

## Screenshots

Add genuine screenshots of the running application under `docs/screenshots/` and link them here before submission. Capture at least the discovery page, a booking in My Bookings, and the admin event-management view. Do not include fabricated or placeholder screenshots.

## My AI Usage

- **Tool:** GitHub Copilot (AI assistant in VS Code).
- **How it was used:** Helped translate the assessment into implementation tasks, draft and refine booking-rule and API tests, implement the Express/Mongoose API and React interface, and identify issues while validating the test suite and production build.
- **Reflection:** AI accelerated scaffolding and surfaced useful edge cases, but its output needed review. In particular, transaction behavior, inventory invariants, password hashing, dependency advisories, and test failures were checked and corrected rather than accepted blindly. I remain responsible for the submitted code and can explain its design and trade-offs.

## AI conversation history submission requirement

The assessment requires an unmodified export of every AI conversation in `prompts/`. Add the original, complete export of this session there before submitting; do not summarize or rewrite it. This workspace does not contain a direct export from the chat tool, so no substitute transcript has been fabricated.

## Submission checklist

- [ ] Create a new public Git repository or bundle for this assessment and push the completed project.
- [ ] Add authentic application screenshots under `docs/screenshots/`.
- [ ] Add the complete, unmodified AI chat export to `prompts/`.
- [ ] Verify `npm test` and `npm run build` results against the final code.
- [ ] Add the deployed application URL if you choose to deploy.
