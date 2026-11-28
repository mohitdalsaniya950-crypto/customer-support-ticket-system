# Testing and verification

## Automated tests

Run from `backend/`:

```powershell
npm test
npm audit --omit=dev
```

The database-independent Node test suite covers supported file signatures, ticket ownership/assignment boundaries, employee queue visibility, search-scope composition, SLA target calculation, and overdue handling.

Build the client from `frontend/`:

```powershell
npm run build
```

## Read-only API smoke checks

With the API and MongoDB running, verify:

- `GET /api/health`
- Authenticated reads: `GET /api/tickets?meta=true`, `/api/tickets/stats`, `/api/categories`, `/api/notifications`, `/api/analytics/overview`
- Staff-only reads using a manager/admin account: `/api/analytics/team`, `/api/users`
- Existing ticket detail/activity/attachment metadata using an authorized account

These checks do not require creating tickets or changing user records. Do not run mutation tests against a database containing development or customer records.

## Manual acceptance checklist

- Customer registration/login and role-specific ticket visibility.
- Customer creates a ticket; ticket receives a sequential public number and SLA due dates.
- Customer can comment and cannot see internal notes.
- Employee sees/claims only open unassigned work and can update assigned work.
- Manager/admin assignment, category controls, team analytics, and CSV download.
- Attachment extension/MIME/signature checks, size limit, authorization, and download behavior.
- Profile/password changes invalidate existing sessions; logout invalidates the current token.
- Password reset sends no email unless Resend credentials are configured; requests do not reveal whether an account exists.
- Mobile navigation, ticket pagination/search, notification states, keyboard-accessible dialog, and visible error/loading states.

## Validation record for this source package

- `backend/npm test`: 5 tests passed.
- `node --check` over backend JavaScript: passed.
- `backend/npm audit --omit=dev`: 0 vulnerabilities reported.
- `frontend/npm run build`: passed; Vite reported only ignored React Router `"use client"` bundling directives.
- Local backend health and frontend HTTP checks: both returned 200.
- Authenticated read-only API checks: ticket list/detail/stats/activity, categories, users, notifications, analytics, team, and attachment metadata returned 200.
- Customer ticket-detail smoke check: no internal comments or internal-note activity was returned.
- Password-reset UI displayed the configured service-unavailable message because Resend credentials are not set.

The existing development database was not reset or modified for these checks. API mutation workflows should be tested only against a disposable, dedicated test database.
