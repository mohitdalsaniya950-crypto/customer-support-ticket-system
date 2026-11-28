import express from 'express';
import Notification from '../models/Notification.js';
import { protect } from '../middleware/auth.js';
import asyncHandler from '../middleware/asyncHandler.js';

const router = express.Router();
router.use(protect);

function parsePositiveInteger(value, fallback, maximum) {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 && parsed <= maximum ? parsed : null;
}

router.get('/', asyncHandler(async (req, res) => {
  const page = parsePositiveInteger(req.query.page, 1, 100000);
  const limit = parsePositiveInteger(req.query.limit, 20, 50);
  if (!page || !limit) return res.status(400).json({ message: 'Page and limit must be positive integers (limit max 50).' });
  const filter = { recipient: req.user._id };
  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter).populate('actor', 'name role').populate('ticket', 'ticketNumber title status')
      .sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ ...filter, readAt: null })
  ]);
  res.json({ items, page, limit, total, pages: Math.ceil(total / limit), unreadCount });
}));

router.patch('/read-all', asyncHandler(async (req, res) => {
  const result = await Notification.updateMany(
    { recipient: req.user._id, readAt: null },
    { $set: { readAt: new Date() } }
  );
  res.json({ markedRead: result.modifiedCount });
}));

router.patch('/:id/read', asyncHandler(async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, recipient: req.user._id },
    { $set: { readAt: new Date() } },
    { new: true }
  );
  if (!notification) return res.status(404).json({ message: 'Notification not found' });
  res.json(notification);
}));

export default router;
