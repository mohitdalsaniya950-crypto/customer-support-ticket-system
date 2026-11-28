import mongoose from 'mongoose';

export const DEFAULT_CATEGORIES = ['General', 'Technical', 'Billing', 'Account', 'Other'];

const categorySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
  description: { type: String, trim: true, maxlength: 240, default: '' },
  isActive: { type: Boolean, default: true },
  isSystem: { type: Boolean, default: false }
}, { timestamps: true });

categorySchema.index({ name: 1 }, { unique: true });
categorySchema.index({ isActive: 1, name: 1 });

export default mongoose.model('Category', categorySchema);
