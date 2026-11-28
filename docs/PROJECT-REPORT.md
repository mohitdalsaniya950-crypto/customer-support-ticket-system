# SupportDesk project report

## Abstract

SupportDesk is a role-aware customer support ticket management system built with MongoDB, Express, React, and Node.js. Customers submit and track requests while employees, managers, and administrators coordinate assignments, responses, internal notes, notifications, and reporting.

## Problem statement

Support conversations handled across disconnected channels are difficult to assign, track, and audit. Customers need a clear view of request progress, and support teams need a controlled queue with ownership, communication history, and basic workload reporting.

## Objectives

- Provide a single ticket workspace with role-appropriate access.
- Maintain customer-visible conversations separately from internal staff notes.
- Support assignment, lifecycle management, SLA dates, activity history, and notifications.
- Provide protected attachment workflows and aggregate operational reports.
- Preserve existing development records while extending the original data model.

## Method and implementation

The client is a responsive React application using React Router and Axios. The REST API is built with Express 4 and Mongoose. JWT authentication, role guards, ticket ownership helpers, validation, rate limiting, Helmet, and CORS checks protect the API. MongoDB stores account and ticket data; independently growing comments, activity events, notifications, and attachment metadata are referenced collections.

## Core workflows

1. A customer registers or signs in and creates a support ticket.
2. The system assigns a human-readable ticket number and priority-based SLA targets.
3. Employees review open work and claim a ticket; managers/admins may assign it.
4. Customers and staff exchange public replies. Staff may add a private note that is never returned to customers.
5. Ticket state changes produce activity entries and role-appropriate notifications.
6. Authorized users upload and download validated attachments; managers can inspect aggregate metrics and export a CSV report.

## Security and privacy

Passwords are hashed with bcrypt. Reset tokens are hashed at rest, expire, and are single-use. JWT token versions support session invalidation. The API checks object ownership and role permissions on every protected route. CSV values are escaped and formula-prefixed values neutralized. Local file storage is not intended as a production malware-scanning or multi-instance storage solution.

## Testing

The backend includes database-independent unit tests for access rules, file signatures, SLA behavior, and search-filter composition. The frontend has a production build command. Live read-only route checks are documented in [TESTING.md](./TESTING.md); mutation testing requires a disposable database.

## Limitations and future work

- Replace local development attachment storage with private object storage and malware scanning.
- Add dedicated API integration tests running against a disposable MongoDB instance.
- Add business-calendar SLA schedules, archival/retention jobs, and operational monitoring.
- Configure and verify production email delivery and deployment secrets.
- Add project screenshots after capturing the application in a configured demo environment.

## Screenshots and submission notes

Capture the sign-in page, customer ticket form, ticket detail/conversation, employee queue, admin/team management, and responsive mobile view using a test/demo environment. Do not include production data, credentials, or customer attachments in screenshots or archives.
