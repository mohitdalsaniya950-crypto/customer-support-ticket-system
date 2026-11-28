# Architecture

## Components

```text
Browser
  React + React Router + Axios
       │ Bearer JWT / JSON / multipart upload
       ▼
Express API (backend/server.js)
  security middleware → route modules → access/domain helpers
       │ Mongoose
       ▼
MongoDB

Express API ── optional HTTPS ──► Resend (password-reset email)
Express API ── private local directory ──► PDF/JPEG/PNG attachments
```

## Request flow

1. The frontend stores the access token in browser local storage and sends it in the `Authorization` header.
2. `protect` verifies the token, loads the current user, checks account activation, and compares `tokenVersion`.
3. Route-level role checks and ticket ownership/assignment helpers enforce permissions on the server.
4. Mongoose reads/writes the corresponding documents; new conversation comments, activity logs, notifications, and attachment metadata use their own collections.
5. `asyncHandler` forwards rejected route promises to the centralized error handler, which returns JSON and avoids exposing internal error details for server failures.

## Backend modules

- `server.js`: environment checks, Helmet, CORS, JSON parsing, API rate limiting, routes, and error responses.
- `routes/`: authentication, ticket workflows, user/category administration, notifications, analytics, and attachments.
- `middleware/`: JWT authentication, role guards, async error forwarding, and upload limits.
- `models/`: Mongoose document definitions and indexes.
- `services/`: ticket event/notification creation, SLA calculations, and optional email delivery.
- `utils/`: ticket object access rules and file signature checks.

## Security boundaries

- Customers are scoped to their own tickets. Employees see assigned tickets and open unassigned work; they may claim only open, unassigned work. Managers/admins have staff-wide access.
- Internal comments are excluded from customer responses, including legacy embedded comments.
- Attachment files use generated storage names and downloads require ticket authorization.
- Password reset tokens are random, hashed at rest, expiring, and single-use.
- Notification queries are always scoped by recipient.
- User activation and password changes increment token version to invalidate prior sessions.

## Compatibility and deployment

Model changes are additive; no database reset or migration is required for startup. Existing users without the new `isActive` property remain usable, and existing ticket comments remain available. Newly created records use the expanded schema.

For multi-instance production deployments, replace local attachment storage with private object storage and shared delivery. Configure HTTPS, production CORS origins, database backups, log retention, email credentials, and malware scanning before accepting real customer files.
