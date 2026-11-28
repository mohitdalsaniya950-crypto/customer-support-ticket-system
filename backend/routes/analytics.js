import express from 'express';
import Ticket from '../models/Ticket.js';
import User from '../models/User.js';
import { protect, allowRoles } from '../middleware/auth.js';
import asyncHandler from '../middleware/asyncHandler.js';
import { ticketFilterForUser } from '../utils/ticketAccess.js';

const router = express.Router();
router.use(protect);

router.get('/overview', asyncHandler(async (req, res) => {
  const filter = ticketFilterForUser(req.user);
  const now = new Date();
  const [results, overdueTickets, users] = await Promise.all([
    Ticket.aggregate([
      { $match: filter },
      {
        $facet: {
          total: [{ $count: 'count' }],
          statuses: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
          priorities: [{ $group: { _id: '$priority', count: { $sum: 1 } } }],
          categories: [{ $group: { _id: '$category', count: { $sum: 1 } } }],
          resolution: [
            { $match: { resolvedAt: { $type: 'date' } } },
            { $group: { _id: null, averageMs: { $avg: { $subtract: ['$resolvedAt', '$createdAt'] } } } }
          ],
          trends: [
            { $match: { createdAt: { $gte: new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000) } } },
            { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
            { $sort: { _id: 1 } }
          ]
        }
      }
    ]),
    Ticket.countDocuments({
      ...filter,
      status: { $nin: ['Resolved', 'Closed'] },
      resolutionDueAt: { $lt: now }
    }),
    ['admin', 'manager'].includes(req.user.role)
      ? User.aggregate([
        { $match: { isActive: { $ne: false } } },
        { $group: { _id: '$role', count: { $sum: 1 } } }
      ])
      : Promise.resolve([])
  ]);
  const [data] = results;
  const counts = (items, keys) => Object.fromEntries(keys.map(key => [
    key,
    items.find(item => item._id === key)?.count || 0
  ]));
  const userCounts = Object.fromEntries(users.map(item => [item._id, item.count]));
  const [total] = data.total;
  res.json({
    tickets: total?.count || 0,
    byStatus: counts(data.statuses, ['Open', 'Assigned', 'In Progress', 'Pending', 'Resolved', 'Closed']),
    byPriority: counts(data.priorities, ['Low', 'Medium', 'High', 'Critical']),
    byCategory: data.categories.map(item => ({ category: item._id || 'General', count: item.count })),
    overdue: overdueTickets,
    averageResolutionHours: data.resolution[0]?.averageMs
      ? Math.round(data.resolution[0].averageMs / (60 * 60 * 1000) * 10) / 10
      : null,
    ticketTrends: data.trends,
    users: ['admin', 'manager'].includes(req.user.role)
      ? {
        total: Object.values(userCounts).reduce((sum, count) => sum + count, 0),
        customers: userCounts.customer || 0,
        employees: userCounts.employee || 0,
        managers: userCounts.manager || 0,
        admins: userCounts.admin || 0
      }
      : null
  });
}));

router.get('/team', allowRoles('admin', 'manager'), asyncHandler(async (_req, res) => {
  const employees = await User.find({ role: 'employee', isActive: { $ne: false } })
    .select('name email department')
    .sort({ name: 1 });
  const aggregates = await Ticket.aggregate([
    { $match: { assignedTo: { $ne: null } } },
    {
      $group: {
        _id: '$assignedTo',
        assigned: { $sum: 1 },
        open: { $sum: { $cond: [{ $in: ['$status', ['Open', 'Assigned']] }, 1, 0] } },
        inProgress: { $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] } },
        resolved: { $sum: { $cond: [{ $in: ['$status', ['Resolved', 'Closed']] }, 1, 0] } },
        critical: { $sum: { $cond: [{ $eq: ['$priority', 'Critical'] }, 1, 0] } }
      }
    }
  ]);
  const statsById = new Map(aggregates.map(item => [String(item._id), item]));
  res.json(employees.map(employee => ({
    id: employee.id,
    name: employee.name,
    email: employee.email,
    department: employee.department,
    ...(statsById.get(employee.id) || { assigned: 0, open: 0, inProgress: 0, resolved: 0, critical: 0 })
  })));
}));

function csvCell(value) {
  const text = String(value ?? '');
  const safe = /^[\s\u0000-\u001f]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

router.get('/reports/tickets.csv', allowRoles('admin', 'manager'), asyncHandler(async (req, res) => {
  if ((req.query.from !== undefined && typeof req.query.from !== 'string') ||
      (req.query.to !== undefined && typeof req.query.to !== 'string'))
    return res.status(400).json({ message: 'Date filters must be single date values.' });
  const from = req.query.from ? new Date(req.query.from) : null;
  const to = req.query.to ? new Date(req.query.to) : null;
  if ((from && Number.isNaN(from.getTime())) || (to && Number.isNaN(to.getTime())))
    return res.status(400).json({ message: 'Date filters must be valid dates.' });
  if (to && typeof req.query.to === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.to))
    to.setUTCHours(23, 59, 59, 999);
  if (from && to && from > to)
    return res.status(400).json({ message: 'The start date must be on or before the end date.' });
  const filter = {};
  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = from;
    if (to) filter.createdAt.$lte = to;
  }
  const tickets = await Ticket.find(filter)
    .select('ticketNumber title category priority status customer assignedTo createdAt resolvedAt')
    .populate('customer', 'name email')
    .populate('assignedTo', 'name email')
    .sort({ createdAt: -1 })
    .limit(10000)
    .lean();
  const rows = [
    ['Ticket', 'Title', 'Category', 'Priority', 'Status', 'Customer', 'Customer email', 'Assignee', 'Created', 'Resolved'],
    ...tickets.map(ticket => [
      ticket.ticketNumber || ticket._id,
      ticket.title,
      ticket.category,
      ticket.priority,
      ticket.status,
      ticket.customer?.name,
      ticket.customer?.email,
      ticket.assignedTo?.name,
      ticket.createdAt?.toISOString(),
      ticket.resolvedAt?.toISOString()
    ])
  ];
  res.type('text/csv; charset=utf-8');
  res.attachment('supportdesk-tickets.csv');
  res.send(rows.map(row => row.map(csvCell).join(',')).join('\r\n'));
}));

export default router;
