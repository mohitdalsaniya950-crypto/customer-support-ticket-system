import express from 'express';
import mongoose from 'mongoose';
import Ticket from '../models/Ticket.js';
import User from '../models/User.js';
import Counter from '../models/Counter.js';
import Category, { DEFAULT_CATEGORIES } from '../models/Category.js';
import Comment from '../models/Comment.js';
import ActivityLog from '../models/ActivityLog.js';
import Attachment from '../models/Attachment.js';
import { protect, allowRoles } from '../middleware/auth.js';
import asyncHandler from '../middleware/asyncHandler.js';
import { canViewTicket, canWorkOnTicket, isTicketCustomer, ticketFilterForUser, withTicketSearch } from '../utils/ticketAccess.js';
import { getSlaDeadlines } from '../services/sla.js';
import { createNotification, notifyActiveStaff, recordActivity } from '../services/ticketEvents.js';

const router = express.Router();
const statuses = ['Open', 'Assigned', 'In Progress', 'Pending', 'Resolved', 'Closed'];
const priorities = ['Low', 'Medium', 'High', 'Critical'];
const sortFields = ['createdAt', 'updatedAt', 'priority', 'status'];
const commentLimit = 5000;

router.use(protect);

function parsePositiveInteger(value, fallback, maximum) {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 && parsed <= maximum ? parsed : null;
}

async function nextTicketNumber() {
  const counter = await Counter.findByIdAndUpdate(
    'tickets',
    { $inc: { sequence: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
  return `SUP-${String(counter.sequence).padStart(6, '0')}`;
}

function populateTicket(query) {
  return query
    .populate('customer', 'name email')
    .populate('assignedTo', 'name email role')
    .populate('comments.author', 'name role');
}

function activityForViewer(items, user) {
  return items.map(item => {
    const activity = item.toObject();
    if (user.role === 'customer') delete activity.details;
    return activity;
  });
}

async function validateCategory(name) {
  const normalized = name.trim();
  const builtIn = DEFAULT_CATEGORIES.find(value => value.toLowerCase() === normalized.toLowerCase());
  if (builtIn) return builtIn;
  const category = await Category.findOne({ name: normalized, isActive: true });
  return category?.name || null;
}

router.get('/meta/employees', allowRoles('admin', 'manager', 'employee'), asyncHandler(async (_req, res) => {
  const employees = await User.find({ role: 'employee', isActive: { $ne: false } })
    .select('name email role department')
    .sort({ name: 1 });
  res.json(employees);
}));

router.get('/stats', asyncHandler(async (req, res) => {
  const counts = await Ticket.aggregate([
    { $match: ticketFilterForUser(req.user) },
    { $group: { _id: '$status', count: { $sum: 1 } } }
  ]);
  const byStatus = Object.fromEntries(statuses.map(status => [
    status,
    counts.find(item => item._id === status)?.count || 0
  ]));
  res.json({
    total: Object.values(byStatus).reduce((sum, count) => sum + count, 0),
    open: (byStatus.Open || 0) + (byStatus.Assigned || 0) + (byStatus.Pending || 0),
    inProgress: byStatus['In Progress'] || 0,
    resolved: (byStatus.Resolved || 0) + (byStatus.Closed || 0)
  });
}));

router.get('/', asyncHandler(async (req, res) => {
  const filter = ticketFilterForUser(req.user);
  if (req.query.status !== undefined) {
    if (typeof req.query.status !== 'string' || !statuses.includes(req.query.status))
      return res.status(400).json({ message: 'Invalid ticket status filter.' });
    filter.status = req.query.status;
  }
  if (req.query.priority !== undefined) {
    if (typeof req.query.priority !== 'string' || !priorities.includes(req.query.priority))
      return res.status(400).json({ message: 'Invalid ticket priority filter.' });
    filter.priority = req.query.priority;
  }
  if (req.query.category !== undefined) {
    if (typeof req.query.category !== 'string' || req.query.category.length > 60)
      return res.status(400).json({ message: 'Invalid ticket category filter.' });
    filter.category = req.query.category;
  }
  if (req.query.assignedTo !== undefined) {
    if (!['admin', 'manager'].includes(req.user.role))
      return res.status(403).json({ message: 'Only managers can filter tickets by assignee.' });
    if (req.query.assignedTo !== 'unassigned' && !mongoose.isValidObjectId(req.query.assignedTo))
      return res.status(400).json({ message: 'Invalid assignee filter.' });
    filter.assignedTo = req.query.assignedTo === 'unassigned' ? null : req.query.assignedTo;
  }
  if (req.query.search !== undefined && typeof req.query.search !== 'string')
    return res.status(400).json({ message: 'Search must be a single string value.' });
  if (typeof req.query.search === 'string' && req.query.search.trim()) {
    Object.assign(filter, withTicketSearch(filter, req.query.search));
  }

  const sortBy = req.query.sortBy === undefined ? 'createdAt' : req.query.sortBy;
  const order = req.query.order === undefined ? 'desc' : req.query.order;
  if (typeof sortBy !== 'string' || !sortFields.includes(sortBy) || !['asc', 'desc'].includes(order))
    return res.status(400).json({ message: 'Invalid ticket sorting options.' });
  const sort = { [sortBy]: order === 'asc' ? 1 : -1 };
  const paginated = req.query.page !== undefined || req.query.limit !== undefined || req.query.meta === 'true';
  if (!paginated) {
    const tickets = await populateTicket(Ticket.find(filter).select('-comments').sort(sort));
    return res.json(tickets);
  }

  const page = parsePositiveInteger(req.query.page, 1, 100000);
  const limit = parsePositiveInteger(req.query.limit, 25, 100);
  if (!page || !limit) return res.status(400).json({ message: 'Page and limit must be positive integers (limit max 100).' });
  const [tickets, total] = await Promise.all([
    populateTicket(Ticket.find(filter).select('-comments').sort(sort).skip((page - 1) * limit).limit(limit)),
    Ticket.countDocuments(filter)
  ]);
  res.json({
    items: tickets,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) }
  });
}));

router.post('/', asyncHandler(async (req, res) => {
  const { title, description, category = 'General', priority = 'Medium' } = req.body || {};
  if (typeof title !== 'string' || !title.trim() || title.trim().length > 120 ||
      typeof description !== 'string' || !description.trim() || description.trim().length > 5000)
    return res.status(400).json({ message: 'A title (up to 120 characters) and description (up to 5000 characters) are required.' });
  if (typeof category !== 'string' || category.trim().length > 60)
    return res.status(400).json({ message: 'Invalid ticket category.' });
  if (!priorities.includes(priority))
    return res.status(400).json({ message: 'Invalid ticket priority.' });
  const validCategory = await validateCategory(category);
  if (!validCategory) return res.status(400).json({ message: 'Choose an active ticket category.' });

  const createdAt = new Date();
  const ticket = await Ticket.create({
    ticketNumber: await nextTicketNumber(),
    title: title.trim(),
    description: description.trim(),
    category: validCategory,
    priority,
    customer: req.user._id,
    ...getSlaDeadlines(createdAt, priority)
  });
  await recordActivity(ticket._id, req.user._id, 'ticket_created');
  await notifyActiveStaff({
    actorId: req.user._id,
    ticketId: ticket._id,
    type: 'ticket_created',
    message: 'A new support ticket was created.'
  });
  const created = await populateTicket(Ticket.findById(ticket._id));
  res.status(201).json(created);
}));

router.get('/:id/activity', asyncHandler(async (req, res) => {
  const ticket = await Ticket.findById(req.params.id).select('customer assignedTo status');
  if (!ticket) return res.status(404).json({ message: 'Ticket not found' });
  if (!canViewTicket(ticket, req.user))
    return res.status(403).json({ message: 'You do not have permission to view this ticket.' });
  const filter = { ticket: ticket._id };
  if (req.user.role === 'customer') filter.action = { $ne: 'internal_note_added' };
  const activity = await ActivityLog.find(filter)
    .populate('actor', 'name role')
    .sort({ createdAt: -1 })
    .limit(100);
  res.json(activityForViewer(activity.reverse(), req.user));
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const ticket = await populateTicket(Ticket.findById(req.params.id));
  if (!ticket) return res.status(404).json({ message: 'Ticket not found' });
  if (!canViewTicket(ticket, req.user))
    return res.status(403).json({ message: 'You do not have permission to view this ticket.' });

  const commentFilter = { ticket: ticket._id };
  if (req.user.role === 'customer') commentFilter.isInternal = { $ne: true };
  const activityFilter = { ticket: ticket._id };
  if (req.user.role === 'customer') activityFilter.action = { $ne: 'internal_note_added' };
  const [comments, attachments, activity] = await Promise.all([
    Comment.find(commentFilter).populate('author', 'name role').sort({ createdAt: -1 }).limit(100),
    Attachment.find({ ticket: ticket._id }).select('originalName mimeType size uploadedBy createdAt')
      .sort({ createdAt: -1 }).limit(10),
    ActivityLog.find(activityFilter).populate('actor', 'name role').sort({ createdAt: -1 }).limit(25)
  ]);
  const legacyComments = ticket.comments
    .filter(comment => req.user.role !== 'customer' || !comment.isInternal)
    .map(comment => ({
      _id: comment._id,
      author: comment.author,
      message: comment.message,
      isInternal: Boolean(comment.isInternal),
      createdAt: comment.createdAt
    }));
  const combinedComments = [...comments.map(comment => comment.toObject()), ...legacyComments]
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
    .slice(-100);
  res.json({
    ...ticket.toObject(),
    comments: combinedComments,
    activity: activityForViewer(activity.reverse(), req.user),
    attachments: attachments.map(item => ({
      ...item.toObject(),
      downloadUrl: `/attachments/${item.id}`
    }))
  });
}));

router.patch('/:id', asyncHandler(async (req, res) => {
  const ticket = await Ticket.findById(req.params.id);
  if (!ticket) return res.status(404).json({ message: 'Ticket not found' });
  if (req.user.role === 'customer')
    return res.status(403).json({ message: 'Customers cannot directly edit ticket details.' });
  const updates = req.body || {};
  const isClaimRequest = req.user.role === 'employee' &&
    String(updates.assignedTo) === req.user.id &&
    !ticket.assignedTo &&
    ticket.status === 'Open';
  if (!['admin', 'manager'].includes(req.user.role) && !canWorkOnTicket(ticket, req.user) && !isClaimRequest)
    return res.status(403).json({ message: 'Only the assigned employee or a manager can update this ticket.' });

  const allowedFields = ['status', 'priority', 'category', 'assignedTo'];
  if (!Object.keys(updates).length || Object.keys(updates).some(key => !allowedFields.includes(key)))
    return res.status(400).json({ message: 'Only status, priority, category, and assignee can be updated.' });
  if (updates.status !== undefined && !statuses.includes(updates.status))
    return res.status(400).json({ message: 'Invalid ticket status.' });
  if (updates.priority !== undefined && !priorities.includes(updates.priority))
    return res.status(400).json({ message: 'Invalid ticket priority.' });
  if (updates.category !== undefined) {
    if (typeof updates.category !== 'string' || !updates.category.trim())
      return res.status(400).json({ message: 'Invalid ticket category.' });
    const category = await validateCategory(updates.category);
    if (!category) return res.status(400).json({ message: 'Choose an active ticket category.' });
    updates.category = category;
  }

  let newAssignee = ticket.assignedTo;
  if (updates.assignedTo !== undefined) {
    if (!['admin', 'manager'].includes(req.user.role)) {
      if (String(updates.assignedTo) !== req.user.id || ticket.assignedTo || ticket.status !== 'Open')
        return res.status(403).json({ message: 'Employees may only claim unassigned open tickets for themselves.' });
      newAssignee = req.user._id;
    } else if (updates.assignedTo === '' || updates.assignedTo === null) {
      newAssignee = null;
    } else {
      if (typeof updates.assignedTo !== 'string' || !mongoose.isValidObjectId(updates.assignedTo))
        return res.status(400).json({ message: 'Invalid assignee.' });
      const employee = await User.findOne({ _id: updates.assignedTo, role: 'employee', isActive: { $ne: false } }).select('_id');
      if (!employee) return res.status(400).json({ message: 'Assignee must be an active employee.' });
      newAssignee = employee._id;
    }
  }
  if ((updates.priority !== undefined || updates.category !== undefined) &&
      !['admin', 'manager'].includes(req.user.role))
    return res.status(403).json({ message: 'Only managers can change priority or category.' });

  const previous = {
    status: ticket.status,
    priority: ticket.priority,
    category: ticket.category,
    assignedTo: ticket.assignedTo ? String(ticket.assignedTo) : null
  };
  if (updates.status !== undefined) ticket.status = updates.status;
  if (updates.priority !== undefined) {
    ticket.priority = updates.priority;
    Object.assign(ticket, getSlaDeadlines(ticket.createdAt, ticket.priority));
  }
  if (updates.category !== undefined) ticket.category = updates.category;
  if (updates.assignedTo !== undefined) {
    ticket.assignedTo = newAssignee;
    if (newAssignee && ticket.status === 'Open') ticket.status = 'Assigned';
    if (!newAssignee && ['Assigned', 'In Progress'].includes(ticket.status)) ticket.status = 'Open';
  }
  if (ticket.status === 'Resolved' && previous.status !== 'Resolved') ticket.resolvedAt = new Date();
  if (ticket.status === 'Closed' && previous.status !== 'Closed') {
    ticket.closedAt = new Date();
    if (!ticket.resolvedAt) ticket.resolvedAt = ticket.closedAt;
  }
  if (!['Resolved', 'Closed'].includes(ticket.status)) {
    ticket.resolvedAt = null;
    ticket.closedAt = null;
  }
  await ticket.save();

  if (previous.status !== ticket.status)
    await recordActivity(ticket._id, req.user._id, 'status_changed', { from: previous.status, to: ticket.status });
  if (previous.priority !== ticket.priority)
    await recordActivity(ticket._id, req.user._id, 'priority_changed', { from: previous.priority, to: ticket.priority });
  if (previous.category !== ticket.category)
    await recordActivity(ticket._id, req.user._id, 'category_changed', { from: previous.category, to: ticket.category });
  const assignedId = ticket.assignedTo ? String(ticket.assignedTo) : null;
  if (previous.assignedTo !== assignedId) {
    await recordActivity(ticket._id, req.user._id, 'ticket_assigned', { from: previous.assignedTo, to: assignedId });
    if (assignedId) {
      await createNotification({
        recipient: ticket.assignedTo,
        actor: req.user._id,
        ticket: ticket._id,
        type: 'ticket_assigned',
        message: 'A support ticket was assigned to you.'
      });
    }
  }
  if (previous.status !== ticket.status) {
    await createNotification({
      recipient: ticket.customer,
      actor: req.user._id,
      ticket: ticket._id,
      type: ['Resolved', 'Closed'].includes(ticket.status) ? 'ticket_resolved' : 'ticket_updated',
      message: `Your ticket status changed to ${ticket.status}.`
    });
  }
  const updated = await populateTicket(Ticket.findById(ticket._id));
  res.json(updated);
}));

router.post('/:id/comments', asyncHandler(async (req, res) => {
  const ticket = await Ticket.findById(req.params.id);
  if (!ticket) return res.status(404).json({ message: 'Ticket not found' });
  if (!canViewTicket(ticket, req.user))
    return res.status(403).json({ message: 'You do not have permission to view this ticket.' });
  if (req.user.role !== 'customer' && !canWorkOnTicket(ticket, req.user))
    return res.status(403).json({ message: 'Only the assigned employee or a manager can reply.' });

  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  const isInternal = req.body?.isInternal === true;
  if (!message || message.length > commentLimit)
    return res.status(400).json({ message: 'Comment must be between 1 and 5000 characters.' });
  if (req.user.role === 'customer' && isInternal)
    return res.status(403).json({ message: 'Customers cannot add internal notes.' });
  if (req.body?.isInternal !== undefined && typeof req.body.isInternal !== 'boolean')
    return res.status(400).json({ message: 'isInternal must be a boolean.' });

  const comment = await Comment.create({
    ticket: ticket._id,
    author: req.user._id,
    message,
    isInternal
  });
  if (req.user.role !== 'customer' && !isInternal && !ticket.firstResponseAt) {
    ticket.firstResponseAt = new Date();
    await ticket.save();
  }
  await recordActivity(ticket._id, req.user._id, isInternal ? 'internal_note_added' : 'comment_added');

  if (!isInternal && req.user.role === 'customer') {
    if (ticket.assignedTo) {
      await createNotification({
        recipient: ticket.assignedTo,
        actor: req.user._id,
        ticket: ticket._id,
        type: 'customer_reply',
        message: 'A customer replied to your ticket.'
      });
    } else {
      await notifyActiveStaff({
        actorId: req.user._id,
        ticketId: ticket._id,
        type: 'customer_reply',
        message: 'A customer replied to an unassigned ticket.'
      });
    }
  } else if (!isInternal) {
    await createNotification({
      recipient: ticket.customer,
      actor: req.user._id,
      ticket: ticket._id,
      type: 'staff_reply',
      message: 'Support replied to your ticket.'
    });
  }

  await comment.populate('author', 'name role');
  res.status(201).json({ comment });
}));

router.post('/:id/reopen', asyncHandler(async (req, res) => {
  const ticket = await Ticket.findById(req.params.id);
  if (!ticket) return res.status(404).json({ message: 'Ticket not found' });
  if (req.user.role !== 'customer' || !isTicketCustomer(ticket, req.user))
    return res.status(403).json({ message: 'Only the ticket owner can reopen a ticket.' });
  if (!['Resolved', 'Closed'].includes(ticket.status))
    return res.status(400).json({ message: 'Only resolved or closed tickets can be reopened.' });
  const parsedWindow = Number(process.env.TICKET_REOPEN_WINDOW_DAYS);
  const windowDays = Number.isFinite(parsedWindow) && parsedWindow > 0 ? parsedWindow : 7;
  const resolvedAt = ticket.resolvedAt || ticket.closedAt || ticket.updatedAt;
  if (Date.now() - new Date(resolvedAt).getTime() > windowDays * 24 * 60 * 60 * 1000)
    return res.status(400).json({ message: `Tickets can only be reopened within ${windowDays} days of resolution.` });

  const previousStatus = ticket.status;
  ticket.status = ticket.assignedTo ? 'Assigned' : 'Open';
  ticket.resolvedAt = null;
  ticket.closedAt = null;
  ticket.reopenedAt = new Date();
  await ticket.save();
  await recordActivity(ticket._id, req.user._id, 'ticket_reopened', { from: previousStatus, to: ticket.status });
  if (ticket.assignedTo) {
    await createNotification({
      recipient: ticket.assignedTo,
      actor: req.user._id,
      ticket: ticket._id,
      type: 'customer_reply',
      message: 'A customer reopened your ticket.'
    });
  } else {
    await notifyActiveStaff({
      actorId: req.user._id,
      ticketId: ticket._id,
      type: 'customer_reply',
      message: 'A customer reopened an unassigned ticket.'
    });
  }
  const updated = await populateTicket(Ticket.findById(ticket._id));
  res.json(updated);
}));

export default router;
