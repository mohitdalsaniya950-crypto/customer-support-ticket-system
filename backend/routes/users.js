import express from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { protect, allowRoles } from '../middleware/auth.js';
import asyncHandler from '../middleware/asyncHandler.js';

const router = express.Router();
const roles = ['admin', 'manager', 'employee', 'customer'];
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const parsePositiveInteger = (value, fallback, maximum) => {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 && parsed <= maximum ? parsed : null;
};
router.use(protect, allowRoles('admin'));

router.get('/', asyncHandler(async (req, res) => {
  const page = parsePositiveInteger(req.query.page, 1, 100000);
  const limit = parsePositiveInteger(req.query.limit, 25, 100);
  if (!page || !limit) return res.status(400).json({ message: 'Page and limit must be positive integers (limit max 100).' });
  const filter = {};
  if (req.query.role !== undefined) {
    if (typeof req.query.role !== 'string' || !roles.includes(req.query.role))
      return res.status(400).json({ message: 'Invalid user role filter.' });
    filter.role = req.query.role;
  }
  if (req.query.active !== undefined && !['true', 'false'].includes(req.query.active))
    return res.status(400).json({ message: 'The active filter must be true or false.' });
  if (req.query.active === 'true') filter.isActive = { $ne: false };
  if (req.query.active === 'false') filter.isActive = false;
  if (req.query.search !== undefined && typeof req.query.search !== 'string')
    return res.status(400).json({ message: 'Search must be a single string value.' });
  if (typeof req.query.search === 'string' && req.query.search.trim()) {
    const search = req.query.search.trim().slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
      { department: { $regex: search, $options: 'i' } }
    ];
  }

  const [users, total] = await Promise.all([
    User.find(filter).select('name email role phone department isActive lastLoginAt createdAt')
      .sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    User.countDocuments(filter)
  ]);
  res.json({ users, page, limit, total, pages: Math.ceil(total / limit) });
}));

router.post('/', asyncHandler(async (req, res) => {
  const { name, email, password, role, department, phone } = req.body || {};
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 100 ||
      !emailPattern.test(normalizedEmail) ||
      typeof password !== 'string' || password.length < 8 || password.length > 128 ||
      !roles.includes(role))
    return res.status(400).json({ message: 'A valid name, email, password, and role are required.' });
  if (await User.exists({ email: normalizedEmail }))
    return res.status(409).json({ message: 'Email already registered' });

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password: await bcrypt.hash(password, 12),
    role,
    department: typeof department === 'string' ? department.trim().slice(0, 80) : '',
    phone: typeof phone === 'string' ? phone.trim().slice(0, 30) : ''
  });
  res.status(201).json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.department,
      phone: user.phone,
      isActive: user.isActive
    }
  });
}));

router.patch('/:id', asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).select('+tokenVersion');
  if (!user) return res.status(404).json({ message: 'User not found' });
  const { name, role, department, phone, isActive } = req.body || {};
  if (user.id === req.user.id && (role && role !== 'admin' || isActive === false))
    return res.status(400).json({ message: 'You cannot deactivate or demote your own account.' });
  if (name !== undefined) {
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 100)
      return res.status(400).json({ message: 'Name must be between 1 and 100 characters.' });
    user.name = name.trim();
  }
  if (role !== undefined) {
    if (!roles.includes(role)) return res.status(400).json({ message: 'Invalid user role.' });
    user.role = role;
  }
  if (department !== undefined) {
    if (typeof department !== 'string' || department.length > 80)
      return res.status(400).json({ message: 'Department cannot exceed 80 characters.' });
    user.department = department.trim();
  }
  if (phone !== undefined) {
    if (typeof phone !== 'string' || phone.length > 30)
      return res.status(400).json({ message: 'Phone cannot exceed 30 characters.' });
    user.phone = phone.trim();
  }
  if (isActive !== undefined) {
    if (typeof isActive !== 'boolean') return res.status(400).json({ message: 'isActive must be a boolean.' });
    if (user.isActive !== isActive) user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.isActive = isActive;
  }
  await user.save();
  res.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.department,
      phone: user.phone,
      isActive: user.isActive
    }
  });
}));

export default router;
