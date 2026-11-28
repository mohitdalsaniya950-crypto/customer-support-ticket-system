import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import asyncHandler from './asyncHandler.js';

export const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: 'Login required' });

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError)
      return res.status(401).json({ message: 'Invalid or expired token' });
    throw error;
  }

  req.user = await User.findById(decoded.id)
    .select('-password -resetPasswordToken -resetPasswordExpires +tokenVersion');
  if (!req.user || req.user.isActive === false)
    return res.status(401).json({ message: 'User is unavailable' });
  if ((decoded.version ?? 0) !== (req.user.tokenVersion ?? 0))
    return res.status(401).json({ message: 'Session expired. Please sign in again.' });
  next();
});

export function allowRoles(...roles) {
  return (req, res, next) => roles.includes(req.user.role)
    ? next()
    : res.status(403).json({ message: 'You do not have permission' });
}
