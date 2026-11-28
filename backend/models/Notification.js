import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema({
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  ticket: { type: mongoose.Schema.Types.ObjectId, ref: 'Ticket', default: null },
  type: {
    type: String,
    required: true,
    enum: ['ticket_created', 'ticket_assigned', 'ticket_updated', 'customer_reply', 'staff_reply', 'ticket_resolved']
  },
  message: { type: String, required: true, trim: true, maxlength: 240 },
  readAt: { type: Date, default: null }
}, { timestamps: true });

notificationSchema.index({ recipient: 1, readAt: 1, createdAt: -1 });

export default mongoose.model('Notification', notificationSchema);
