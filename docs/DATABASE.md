# Database model

MongoDB collections are managed through Mongoose. Object references use MongoDB ObjectIds. Existing `users` and `tickets` documents are retained; new fields are optional/defaulted where needed for compatibility.

## Collections

### User (`users`)

| Field | Type | Notes |
| --- | --- | --- |
| `name`, `email`, `password` | String | Email is lowercase/unique; password is bcrypt-hashed |
| `role` | String enum | `admin`, `manager`, `employee`, `customer` |
| `phone`, `department` | String | Optional profile/staff metadata |
| `isActive` | Boolean | Defaults true; absent legacy values are treated as active |
| `tokenVersion` | Number | Incremented on password change, logout, and account deactivation |
| `resetPasswordToken`, `resetPasswordExpires` | String/Date | Reset token hash and expiry; excluded from normal reads |
| timestamps | Date | Created/updated times |

Indexes: unique email; role/activation/creation time.

### Ticket (`tickets`)

Contains title, description, category, priority, status, customer/assignee references, timestamps, and a bounded-compatible legacy `comments` array. New fields include a sparse unique `ticketNumber`, first-response/resolution due dates, actual response/resolution/closure dates, and reopen date.

Indexes cover customer history, assignee/status queue, status history, priority/status, and category history. No existing comments are migrated or removed.

### Comment (`comments`)

Referenced ticket/author, message, `isInternal`, and timestamps. New comments use this collection so conversations can grow without unbounded growth of a ticket document. The ticket detail API combines them with legacy embedded comments.

Index: ticket and descending creation time.

### ActivityLog (`activitylogs`)

Referenced ticket and actor, enumerated action, optional details, and timestamps. The customer activity endpoint hides internal-note events.

Indexes: ticket/time and actor/time.

### Notification (`notifications`)

Recipient, optional actor/ticket, event type, message, optional read time, and timestamps. List/read operations are recipient-scoped.

Index: recipient/read state/creation time.

### Attachment (`attachments`)

Ticket/uploader references, unique generated `storageKey`, sanitized original name, detected MIME type, size (1 byte–5 MiB), and timestamps. The file bytes are stored outside MongoDB.

Indexes: unique storage key; ticket/time.

### Category (`categories`)

Custom name, description, activation/system flags, and timestamps. Built-in categories are virtual defaults and are not inserted automatically.

Indexes: unique name; activation/name.

### Counter (`counters`)

String `_id` and an incrementing `sequence` used to create `SUP-000001` ticket identifiers. No existing ticket is rewritten to assign a number.

## Relationship summary

- User 1—many Tickets as customer or assignee.
- Ticket 1—many Comment, ActivityLog, Notification, and Attachment documents.
- User 1—many Comments, ActivityLog entries, Notifications, and uploaded Attachments.
- Category is stored as a ticket category name so historical tickets remain readable if a custom category is later deactivated.

## Data lifecycle

There is no automatic deletion or archival. Managers/admins can deactivate users/categories; ticket history remains. Local attachment deletion removes the metadata and file through an authorized API route. Backups and retention policies are deployment responsibilities.
