import mongoose from 'mongoose';

const activityLogSchema = new mongoose.Schema({
  ticket: { type: mongoose.Schema.Types.ObjectId, ref: 'Ticket', required: true },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  action: {
    type: String,
    required: true,
    enum: [
      'ticket_created',
      'ticket_assigned',
      'status_changed',
      'priority_changed',
      'category_changed',
      'comment_added',
      'internal_note_added',
      'ticket_reopened',
      'attachment_added',
      'attachment_removed'
    ]
  },
  details: { type: mongoose.Schema.Types.Mixed, default: {} }
}, { timestamps: true });

activityLogSchema.index({ ticket: 1, createdAt: -1 });
activityLogSchema.index({ actor: 1, createdAt: -1 });

export default mongoose.model('ActivityLog', activityLogSchema);
