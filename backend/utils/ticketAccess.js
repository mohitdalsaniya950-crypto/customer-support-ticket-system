export function isTicketCustomer(ticket, user) {
  return String(ticket.customer?._id || ticket.customer) === String(user._id);
}

export function isTicketAssignee(ticket, user) {
  return String(ticket.assignedTo?._id || ticket.assignedTo) === String(user._id);
}

export function canViewTicket(ticket, user) {
  if (user.role === 'customer') return isTicketCustomer(ticket, user);
  if (user.role === 'employee')
    return isTicketAssignee(ticket, user) || (!ticket.assignedTo && ticket.status === 'Open');
  return ['admin', 'manager'].includes(user.role);
}

export function canWorkOnTicket(ticket, user) {
  if (user.role === 'employee') return isTicketAssignee(ticket, user);
  return ['admin', 'manager'].includes(user.role);
}

export function ticketFilterForUser(user) {
  if (user.role === 'customer') return { customer: user._id };
  if (user.role === 'employee') {
    return {
      $or: [
        { assignedTo: user._id },
        { assignedTo: null, status: 'Open' }
      ]
    };
  }
  return {};
}

export function withTicketSearch(filter, search) {
  const escaped = search.trim().slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return {
    ...filter,
    $and: [
      ...(filter.$and || []),
      {
        $or: [
          { title: { $regex: escaped, $options: 'i' } },
          { description: { $regex: escaped, $options: 'i' } },
          { ticketNumber: { $regex: escaped, $options: 'i' } }
        ]
      }
    ]
  };
}
