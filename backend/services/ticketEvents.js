import ActivityLog from '../models/ActivityLog.js';
import Notification from '../models/Notification.js';
import Ticket from '../models/Ticket.js';
import User from '../models/User.js';

export async function recordActivity(ticket, actor, action, details = {}) {
  return ActivityLog.create({ ticket, actor, action, details });
}

export async function createNotification({ recipient, actor, ticket, type, message }) {
  return Notification.create({ recipient, actor, ticket, type, message });
}

export async function notifyTicketCustomer(ticketId, actorId, type, message) {
  const ticket = await Ticket.findById(ticketId).select('customer');
  if (!ticket) return;
  await createNotification({
    recipient: ticket.customer,
    actor: actorId,
    ticket: ticketId,
    type,
    message
  });
}

export async function notifyActiveStaff({ actorId, ticketId, type, message, exclude = [] } = {}) {
  const excludedIds = [actorId, ...exclude].filter(Boolean).map(String);
  const staff = await User.find({
    role: { $in: ['admin', 'manager'] },
    isActive: { $ne: false },
    _id: { $nin: excludedIds }
  }).select('_id');
  if (!staff.length) return;
  await Notification.insertMany(staff.map(user => ({
    recipient: user._id,
    actor: actorId || null,
    ticket: ticketId || null,
    type,
    message
  })));
}
