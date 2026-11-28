# Software Requirements Specification

## 1. Purpose

SupportDesk is a web application for managing customer support requests through a shared ticket queue. This specification describes its current scope, user roles, functional requirements, and quality requirements.

## 2. Scope

The system provides a React web client, an Express REST API, and MongoDB persistence. It supports account authentication, customer tickets, staff assignment and responses, internal notes, notification tracking, reporting, and protected attachments. Email delivery and local file storage depend on environment configuration.

## 3. User roles

| Role | Main permissions |
| --- | --- |
| Customer | Register/sign in, manage own profile, create and view own tickets, post public replies, upload ticket attachments, reopen a recently resolved ticket |
| Employee | View assigned tickets and open unassigned tickets, claim an open ticket, update assigned ticket status, reply, add internal notes, upload attachments |
| Manager | Staff workflows, assign employees, view team workload, export ticket reports |
| Admin | Manager workflows plus user creation, role assignment, account activation, and category management |

All server routes enforce authorization independently of client navigation. Customers cannot read private notes or other customers' tickets.

## 4. Functional requirements

1. Accounts use hashed passwords and signed, expiring JWT sessions. Disabled accounts and invalidated sessions cannot access protected routes.
2. Registration creates customer accounts only. Administrators may create users with a selected role.
3. Customers can create tickets with a title, description, category, and priority.
4. Tickets have a unique human-readable number when created, status, assignee, timestamps, and priority-based response/resolution targets.
5. Ticket lists support role-scoped search, filters, sorting, and pagination.
6. Employees may claim only unassigned open tickets and may update tickets assigned to them. Managers and admins may assign active employees and manage ticket lifecycle.
7. Ticket conversations support public comments and staff-only internal notes. Existing embedded comments remain readable.
8. Customers may reopen a resolved/closed ticket only within the configured reopen period.
9. Ticket activity events, notifications, and attachment metadata are stored separately from ticket documents.
10. Attachments are limited to PDF/JPEG/PNG files, validated against signatures, and restricted to authorized ticket viewers.
11. Managers/admins can read ticket and team analytics and export bounded CSV reports.
12. Users can update their profile and change their password. Optional password-reset delivery uses Resend.

## 5. Non-functional requirements

- **Security:** Helmet headers, CORS origin allowlisting, API/auth rate limits, role and object-level access checks, input bounds, private attachment downloads, and CSV formula-injection mitigation.
- **Privacy:** Private notes are not returned to customers; users see only their own notifications and customers see only their tickets.
- **Compatibility:** Additive schema changes preserve existing users, tickets, and legacy embedded comments; missing legacy activation flags are treated as active unless explicitly disabled.
- **Reliability:** Async Express handlers forward errors to a centralized JSON error handler. Startup requires valid database and JWT configuration.
- **Usability:** Responsive pages provide loading, empty, error, and success states with keyboard-accessible controls.
- **Maintainability:** Domain models, routes, access helpers, and ticket event/SLA services are separated into modules.

## 6. Constraints and assumptions

- MongoDB is available and reachable through `MONGO_URI`.
- Password-reset emails require a configured Resend API key and verified sender.
- Local uploads are suitable only for development or single-instance deployments. Production should use private object storage and malware scanning.
- Ticket SLA targets use elapsed hours, not business calendars.
- Automated tests currently cover domain helpers; API smoke tests use a running development service and should be read-only unless a dedicated test database is configured.
