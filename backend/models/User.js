import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, minlength: 8 },
  role: { type: String, enum: ['admin', 'manager', 'employee', 'customer'], default: 'customer' },
  phone: { type: String, trim: true, maxlength: 30, default: '' },
  department: { type: String, trim: true, maxlength: 80, default: '' },
  isActive: { type: Boolean, default: true },
  lastLoginAt: { type: Date, default: null },
  tokenVersion: { type: Number, default: 0, select: false },
  resetPasswordToken: { type: String, select: false, default: undefined },
  resetPasswordExpires: { type: Date, select: false, default: undefined }
}, { timestamps: true });

userSchema.index({ role: 1, isActive: 1, createdAt: -1 });

export default mongoose.model('User', userSchema);
