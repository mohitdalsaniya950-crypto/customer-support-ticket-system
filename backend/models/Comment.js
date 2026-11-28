import mongoose from 'mongoose';

const commentSchema = new mongoose.Schema({
  ticket: { type: mongoose.Schema.Types.ObjectId, ref: 'Ticket', required: true },
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  message: { type: String, required: true, trim: true, maxlength: 5000 },
  isInternal: { type: Boolean, default: false }
}, { timestamps: true });

commentSchema.index({ ticket: 1, createdAt: -1 });

export default mongoose.model('Comment', commentSchema);
