import { createHash, randomBytes } from 'node:crypto';
import express from 'express';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { protect } from '../middleware/auth.js';
import asyncHandler from '../middleware/asyncHandler.js';
import { sendPasswordResetEmail } from '../services/email.js';

const router = express.Router();
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many authentication attempts. Try again later.' }
});

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const makeToken = user => jwt.sign(
  { id: user.id, version: user.tokenVersion || 0 },
  process.env.JWT_SECRET,
  { expiresIn: '7d' }
);
const publicUser = user => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  phone: user.phone,
  department: user.department
});
const hashResetToken = token => createHash('sha256').update(token).digest('hex');

router.post('/register', authLimiter, asyncHandler(async (req, res) => {
  const { name, email, password } = req.body || {};
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 100 ||
      !emailPattern.test(normalizedEmail) ||
      typeof password !== 'string' || password.length < 8 || password.length > 128)
    return res.status(400).json({ message: 'Enter a name, valid email, and password between 8 and 128 characters.' });

  if (await User.exists({ email: normalizedEmail }))
    return res.status(409).json({ message: 'Email already registered' });

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password: await bcrypt.hash(password, 12),
    role: 'customer'
  });
  res.status(201).json({ token: makeToken(user), user: publicUser(user) });
}));

router.post('/login', authLimiter, asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const submittedPassword = typeof password === 'string' ? password : '';
  const user = await User.findOne({ email: normalizedEmail, isActive: { $ne: false } }).select('+tokenVersion');
  if (!user || !(await bcrypt.compare(submittedPassword, user.password)))
    return res.status(401).json({ message: 'Incorrect email or password' });

  user.lastLoginAt = new Date();
  await user.save();
  res.json({ token: makeToken(user), user: publicUser(user) });
}));

router.get('/me', protect, (req, res) => res.json({ user: publicUser(req.user) }));

router.patch('/me', protect, asyncHandler(async (req, res) => {
  const { name, email, phone, currentPassword, newPassword } = req.body || {};
  const user = await User.findById(req.user._id).select('+password +tokenVersion');
  if (!user) return res.status(404).json({ message: 'User not found' });

  if (name !== undefined) {
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 100)
      return res.status(400).json({ message: 'Name must be between 1 and 100 characters.' });
    user.name = name.trim();
  }
  if (email !== undefined) {
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!emailPattern.test(normalizedEmail))
      return res.status(400).json({ message: 'Enter a valid email address.' });
    if (normalizedEmail !== user.email && await User.exists({ email: normalizedEmail }))
      return res.status(409).json({ message: 'Email already registered' });
    user.email = normalizedEmail;
  }
  if (phone !== undefined) {
    if (typeof phone !== 'string' || phone.trim().length > 30)
      return res.status(400).json({ message: 'Phone number cannot exceed 30 characters.' });
    user.phone = phone.trim();
  }

  if (newPassword !== undefined) {
    if (typeof currentPassword !== 'string' || !(await bcrypt.compare(currentPassword, user.password)))
      return res.status(401).json({ message: 'Current password is incorrect.' });
    if (typeof newPassword !== 'string' || newPassword.length < 8 || newPassword.length > 128)
      return res.status(400).json({ message: 'New password must be between 8 and 128 characters.' });
    user.password = await bcrypt.hash(newPassword, 12);
    user.tokenVersion = (user.tokenVersion || 0) + 1;
  }

  await user.save();
  res.json({
    user: publicUser(user),
    sessionInvalidated: newPassword !== undefined
  });
}));

router.post('/logout', protect, asyncHandler(async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
  res.json({ message: 'Signed out successfully.' });
}));

router.post('/password-reset/request', authLimiter, asyncHandler(async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!emailPattern.test(email))
    return res.status(400).json({ message: 'Enter a valid email address.' });
  if (!process.env.RESEND_API_KEY?.trim() || !process.env.MAIL_FROM?.trim())
    return res.status(503).json({ message: 'Password reset email is not configured.' });

  const user = await User.findOne({ email, isActive: { $ne: false } }).select('+resetPasswordToken +resetPasswordExpires');
  if (user) {
    const token = randomBytes(32).toString('hex');
    user.resetPasswordToken = hashResetToken(token);
    user.resetPasswordExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();

    const resetUrl = new URL('/reset-password', process.env.CLIENT_URL || 'http://localhost:5173');
    resetUrl.searchParams.set('token', token);
    try {
      await sendPasswordResetEmail({ to: user.email, link: resetUrl.toString() });
    } catch (error) {
      user.resetPasswordToken = undefined;
      user.resetPasswordExpires = undefined;
      await user.save();
      throw error;
    }
  }

  res.status(202).json({ message: 'If that email has an account, password reset instructions will be sent.' });
}));

router.post('/password-reset/confirm', authLimiter, asyncHandler(async (req, res) => {
  const { token, password } = req.body || {};
  if (typeof token !== 'string' || token.length !== 64 ||
      typeof password !== 'string' || password.length < 8 || password.length > 128)
    return res.status(400).json({ message: 'A valid reset token and password (8-128 characters) are required.' });

  const user = await User.findOne({
    resetPasswordToken: hashResetToken(token),
    resetPasswordExpires: { $gt: new Date() },
    isActive: { $ne: false }
  }).select('+resetPasswordToken +resetPasswordExpires +tokenVersion');
  if (!user) return res.status(400).json({ message: 'Reset link is invalid or expired.' });

  user.password = await bcrypt.hash(password, 12);
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpires = undefined;
  await user.save();
  res.json({ message: 'Password reset successfully. Please sign in again.' });
}));

export default router;
