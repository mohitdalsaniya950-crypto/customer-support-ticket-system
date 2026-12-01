# SupportDesk

SupportDesk is a MERN customer-support workspace for customer requests, staff queues, ticket conversations, notifications, and team administration.

## Requirements

- Node.js 18 or newer
- MongoDB (local or Atlas)
- npm

## Run locally

### Backend

```powershell
cd backend
npm install
Copy-Item .env.example .env
```

Set `MONGO_URI` and a unique, high-entropy `JWT_SECRET` in `backend/.env`. Start the API:

```powershell
npm run dev
```

The API listens on `http://localhost:5000`; health is available at `http://localhost:5000/api/health`.

To create the initial administrator, set `ADMIN_NAME`, `ADMIN_EMAIL`, and a unique `ADMIN_PASSWORD` (at least 12 characters) in `.env`, then run `npm run seed` once. The seed script only creates an account if that email is unused; it never resets or modifies an existing account.

For a populated demo workspace, run `npm run seed:demo`. This creates realistic e-commerce users and 50 tickets across open, assigned, in-progress, pending, resolved, and closed states. The demo accounts use the password `Demo1234!`; example logins include `admin@supportdesk.demo`, `priya.manager@supportdesk.demo`, `sofia.support@supportdesk.demo`, and `olivia.chen@example.com`.

To copy an existing local database to an Atlas/Render database, keep `MONGO_URI` pointed at the local source and set `MONGO_TARGET_URI` in the ignored `backend/.env` file to the destination URI from Render. Pause writes to both the local source and Render API while migrating. Run `npm run migrate:db -- --dry-run` first, then `npm run migrate:db` from `backend`. If the target contains users that must be preserved, both commands can use `--merge-existing-users`; this mode is limited to target users with no email/ID conflicts, and all other target collections must contain no documents. By default, any existing target users cause the migration to stop. The command also refuses to proceed if the source and target are the same database or if either database contains unsupported views. Empty collections already created by the API are allowed. It copies collection options, indexes, and documents, then verifies document counts. If interrupted, the target may be partially copied; use a fresh empty target before retrying. Never commit either connection string or database records. The Render API's `MONGO_URI` must point to the same destination database after migration.

### Frontend

In another terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open the Vite URL (normally `http://localhost:5173`). Set `CLIENT_URL` in the backend environment if the frontend uses a different origin.
For a non-local API, copy `frontend/.env.example` to `frontend/.env.local` and set `VITE_API_URL` to the public API base URL.

## Deploy to Render

The root `render.yaml` defines a free Node web service for the API and a static site for the frontend.

1. Create a MongoDB Atlas database for this demo and add a database user.
2. In Render, choose **New → Blueprint**, connect this GitHub repository, and apply `render.yaml`.
3. Enter the Atlas connection string for the API service's `MONGO_URI` when Render requests it. Keep this value private; do not commit it or paste it into chat.
4. After the services are created, verify the frontend and API URLs match `CLIENT_URL` and `VITE_API_URL` in the Blueprint. The API health check is `/api/health`.
5. To populate a dedicated demo database, run `npm run seed:demo` from `backend` with that Atlas URI. The seed includes public demo accounts using the shared password `Demo1234!`; do not use it with a production database.

Render's free web service can sleep when idle, and its local filesystem is ephemeral. Uploaded attachment files may disappear after a restart or redeploy; use persistent/object storage if uploads must be retained.

## Roles and main workflows

- **Customer:** register, create and review owned tickets, reply, upload permitted attachments, request a password reset, and reopen recently resolved tickets.
- **Employee:** view assigned work and open unassigned tickets, claim available work, update owned ticket status, reply, and add private internal notes.
- **Manager:** view team workload, assign employees, manage ticket lifecycle, and export reports.
- **Admin:** all manager workflows plus user creation, role management, account activation, and category management.

Ticket records retain their original embedded comments for backwards compatibility. New comments, activity events, notifications, and attachments are stored separately. Schema additions are additive; the app does not reset or delete existing user or ticket data.

## Configuration

| Variable | Purpose | Default |
| --- | --- | --- |
| `PORT` | API port | `5000` |
| `MONGO_URI` | MongoDB connection string | Local development database |
| `JWT_SECRET` | JWT signing secret; keep private and unique | Required |
| `CLIENT_URL` | Allowed frontend origin | `http://localhost:5173` |
| `RESEND_API_KEY`, `MAIL_FROM` | Optional Resend password-reset delivery | Unset (reset email returns 503) |
| `UPLOAD_DIR` | Local attachment storage directory | `uploads` relative to backend working directory |
| `SLA_RESPONSE_HOURS`, `SLA_HIGH_RESPONSE_HOURS`, `SLA_CRITICAL_RESPONSE_HOURS` | First-response targets by priority | 24 / 8 / 4 hours |
| `SLA_RESOLUTION_HOURS`, `SLA_HIGH_RESOLUTION_HOURS`, `SLA_CRITICAL_RESOLUTION_HOURS` | Resolution targets by priority | 72 / 48 / 24 hours |
| `TICKET_REOPEN_WINDOW_DAYS` | Customer reopen window | 7 days |

Attachments are limited to 5 MiB and PDF/JPEG/PNG signatures are checked. Local disk storage is for development; production deployments should use private object storage, malware scanning, backups, and retention controls. Do not commit `.env`, uploads, or user data.

## API overview

All application endpoints are under `/api`; authenticated endpoints use `Authorization: Bearer <token>`.

- `/auth`: registration, login, profile, logout, and password reset
- `/tickets`: ticket list/detail/create/update, stats, comments, activity, and reopen
- `/users`: admin user management
- `/categories`: category listing and admin configuration
- `/notifications`: recipient-scoped list/read actions
- `/analytics`: role-scoped overview, team workload, and CSV export
- `/attachments`: authenticated ticket upload, listing, download, and admin/manager deletion

See [docs/API.md](./docs/API.md) for request shapes and access rules.

## Verification

```powershell
cd backend
npm test
npm audit --omit=dev
```

```powershell
cd frontend
npm run build
```

The backend tests are database-independent domain tests. Live API smoke checks should use read-only routes unless a dedicated test database is configured.

## Project documentation

See [docs/](./docs/) for the requirements, architecture, database model, API reference, testing notes, and project report. The UI direction and interaction notes are in [frontend/DESIGN.md](./frontend/DESIGN.md).
