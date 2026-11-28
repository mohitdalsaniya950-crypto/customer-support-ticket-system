# SupportDesk design direction

## Product experience

SupportDesk is a focused support workspace, not a generic analytics dashboard. The interface prioritizes the current ticket queue, clear ownership, and an easy-to-follow conversation. Customers get a direct request form and a view of their own tickets; staff get ticket status controls, assignments, and a team directory where their role allows it.

## UI audit and decisions

- The previous sidebar contained non-functional links. Navigation now switches between overview, tickets, and the available team directory.
- Tickets were difficult to find in a growing list. The inbox now supports text search and status/priority filters while preserving the existing API.
- Ticket comments were not loaded from the detail endpoint before rendering. Selecting a ticket now loads its populated conversation.
- Several request failures had no user-facing message. Loading, error, success, empty, and submitting states are now explicit.
- The previous small-screen layout hid all navigation. It now provides a compact, keyboard-operable menu and ticket cards instead of a wide table.
- Forms, tables, dialogs, status indicators, focus states, and reduced-motion behavior were reviewed as part of the redesign.

## Visual system

The visual direction is calm and practical: deep evergreen navigation, warm off-white work surfaces, restrained leaf-green actions, and muted amber/blue status accents. Color is used to distinguish ticket states, not as decoration.

| Token | Value | Use |
| --- | --- | --- |
| Forest | `#142a22` | Navigation and primary actions |
| Forest soft | `#1b382d` | Active workspace surfaces |
| Leaf | `#d7ef9b` | Brand and active-state accent |
| Canvas | `#f5f7f3` | Application background |
| Paper | `#ffffff` | Cards, forms, and dialogs |
| Ink | `#17241f` | Primary text |
| Muted | `#78847e` | Supporting text |
| Line | `#e7ebe5` | Borders and separators |

Typography uses the native system sans-serif stack to avoid an external font request. Spacing and surface treatments favor compact, readable layouts over oversized cards and heavy gradients.

## Interaction and accessibility

- Frequent controls use short color/transform transitions; reduced-motion preferences disable them.
- Navigation exposes its current page, form fields have visible labels, buttons have accessible names, and status is conveyed with text as well as color.
- Ticket details use a labeled modal with Escape handling, focus restoration, and keyboard focus containment.
- On narrow screens the navigation becomes a menu and the ticket table becomes a set of readable cards.
- Loading, empty, validation, and request-error states remain visible and understandable.

## Functional boundaries

The redesign keeps React Router, Axios, authentication, user roles, and the Express API. Ticket creation, server-side search/filter/pagination, status/priority changes, assignment/claiming, public replies, private staff notes, attachments, and customer/staff visibility use live API data. The dashboard reads aggregate statistics, team workload, and recipient-scoped notifications; admins manage users and categories, while users can edit their profile and change their password.

Three-dimensional rendering and charting dependencies were intentionally not added: the ticket volume does not justify their bundle and GPU cost. The status pipeline uses live ticket counts and CSS bars instead.
