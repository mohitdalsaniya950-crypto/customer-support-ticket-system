# API reference

Base URL: `http://localhost:5000/api`. Protected routes require `Authorization: Bearer <JWT>`. JSON request bodies use `Content-Type: application/json`; uploads use multipart form field `file`.

## Authentication

| Method and path | Access | Description |
| --- | --- | --- |
| `POST /auth/register` | Public | Create customer account; body `{name,email,password}` |
| `POST /auth/login` | Public | Authenticate; body `{email,password}` |
| `GET /auth/me` | Signed-in | Current public profile |
| `PATCH /auth/me` | Signed-in | Update `name`, `email`, `phone`; password change additionally requires `currentPassword` and `newPassword` |
| `POST /auth/logout` | Signed-in | Increment token version |
| `POST /auth/password-reset/request` | Public, rate-limited | Body `{email}`; requires Resend configuration |
| `POST /auth/password-reset/confirm` | Public, rate-limited | Body `{token,password}` |

## Tickets

| Method and path | Access | Description |
| --- | --- | --- |
| `GET /tickets` | Signed-in | Role-scoped list; optional `search`, `status`, `priority`, `category`, `assignedTo`, `sortBy`, `order` |
| `GET /tickets?meta=true&page=1&limit=25` | Signed-in | Paginated result `{items,pagination}`; max `limit=100` |
| `GET /tickets/stats` | Signed-in | Counts scoped to caller |
| `GET /tickets/meta/employees` | Staff | Active employee directory for assignment |
| `POST /tickets` | Signed-in | Create a ticket; customer is always the authenticated user |
| `GET /tickets/:id` | Authorized viewer | Ticket, visible comments, and attachment metadata |
| `PATCH /tickets/:id` | Assigned employee/manager/admin | Update `status`, `priority`, `category`, and/or `assignedTo` |
| `POST /tickets/:id/comments` | Owner or permitted staff | Body `{message,isInternal?}`; customers cannot create internal notes |
| `GET /tickets/:id/activity` | Authorized viewer | Up to 100 events; internal-note events hidden from customers |
| `POST /tickets/:id/reopen` | Owning customer | Reopen resolved/closed ticket within configured window |

The unpaginated `GET /tickets` form continues to return an array for existing clients. New clients should request `meta=true`.

## Administration and notifications

| Method and path | Access | Description |
| --- | --- | --- |
| `GET /users?page=1&limit=25` | Admin | Paginated user search/filter |
| `POST /users` | Admin | Create a user with a role |
| `PATCH /users/:id` | Admin | Update role/profile/activation; self-demotion/deactivation is blocked |
| `GET /categories` | Signed-in | Active categories; admin also sees inactive custom categories |
| `POST /categories` | Admin | Create custom category |
| `PATCH /categories/:id` | Admin | Update/deactivate custom category |
| `DELETE /categories/:id` | Admin | Deactivate custom category without rewriting ticket history |
| `GET /notifications` | Signed-in | Recipient-scoped paginated notifications and unread count |
| `PATCH /notifications/:id/read` | Signed-in | Mark caller's notification read |
| `PATCH /notifications/read-all` | Signed-in | Mark all caller's notifications read |

## Analytics and files

| Method and path | Access | Description |
| --- | --- | --- |
| `GET /analytics/overview` | Signed-in | Scoped ticket totals, status/priority/category counts, overdue count, resolution time, trends |
| `GET /analytics/team` | Admin/manager | Employee ticket workload |
| `GET /analytics/reports/tickets.csv` | Admin/manager | CSV export; optional ISO `from` and `to` filters; maximum 10,000 rows |
| `GET /attachments/ticket/:ticketId` | Authorized viewer | Attachment metadata |
| `POST /attachments/ticket/:ticketId` | Ticket owner or permitted staff | Upload one PDF/JPEG/PNG, maximum 5 MiB |
| `GET /attachments/:id` | Authorized viewer | Protected attachment download |
| `DELETE /attachments/:id` | Admin/manager | Remove attachment metadata and local file |

## Error behavior

Errors use JSON `{ "message": "..." }`. Common statuses are 400 for invalid input, 401 for missing/invalid sessions, 403 for denied access, 404 for missing routes/records, 409 for uniqueness conflicts, 413 for oversized uploads, and 5xx for unexpected server errors.
