import mongoose from 'mongoose';

const attachmentSchema = new mongoose.Schema({
  ticket: { type: mongoose.Schema.Types.ObjectId, ref: 'Ticket', required: true },
  uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  storageKey: { type: String, required: true, unique: true },
  originalName: { type: String, required: true, trim: true, maxlength: 255 },
  mimeType: { type: String, required: true, enum: ['application/pdf', 'image/jpeg', 'image/png'] },
  size: { type: Number, required: true, min: 1, max: 5 * 1024 * 1024 }
}, { timestamps: true });

attachmentSchema.index({ ticket: 1, createdAt: -1 });

export default mongoose.model('Attachment', attachmentSchema);
