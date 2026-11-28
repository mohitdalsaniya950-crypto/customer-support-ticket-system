import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import express from 'express';
import Attachment from '../models/Attachment.js';
import Ticket from '../models/Ticket.js';
import { protect, allowRoles } from '../middleware/auth.js';
import asyncHandler from '../middleware/asyncHandler.js';
import { uploadAttachment, MAX_ATTACHMENT_SIZE } from '../middleware/upload.js';
import { detectAllowedFile } from '../utils/fileSignatures.js';
import { canViewTicket, canWorkOnTicket } from '../utils/ticketAccess.js';
import { createNotification, notifyActiveStaff, recordActivity } from '../services/ticketEvents.js';

const router = express.Router();
const uploadDirectory = path.resolve(process.env.UPLOAD_DIR || 'uploads');
const maxPerTicket = 10;

router.use(protect);

router.get('/ticket/:ticketId', asyncHandler(async (req, res) => {
  const ticket = await Ticket.findById(req.params.ticketId).select('customer assignedTo status');
  if (!ticket) return res.status(404).json({ message: 'Ticket not found' });
  if (!canViewTicket(ticket, req.user))
    return res.status(403).json({ message: 'You do not have permission to view these attachments.' });
  const attachments = await Attachment.find({ ticket: ticket._id })
    .populate('uploadedBy', 'name role')
    .sort({ createdAt: -1 })
    .select('-storageKey');
  res.json(attachments.map(item => ({ ...item.toObject(), downloadUrl: `/attachments/${item.id}` })));
}));

router.post('/ticket/:ticketId', uploadAttachment.single('file'), asyncHandler(async (req, res) => {
  const ticket = await Ticket.findById(req.params.ticketId);
  if (!ticket) return res.status(404).json({ message: 'Ticket not found' });
  if (req.user.role === 'customer' && !canViewTicket(ticket, req.user))
    return res.status(403).json({ message: 'Not your ticket' });
  if (req.user.role !== 'customer' && !canWorkOnTicket(ticket, req.user))
    return res.status(403).json({ message: 'Only the assigned employee or a manager can add attachments.' });
  if (!req.file) return res.status(400).json({ message: 'Choose a PDF, JPEG, or PNG file to upload.' });
  if (await Attachment.countDocuments({ ticket: ticket._id }) >= maxPerTicket)
    return res.status(400).json({ message: `A ticket can have at most ${maxPerTicket} attachments.` });

  const detected = detectAllowedFile(req.file.buffer);
  if (!detected || detected.mimeType !== req.file.mimetype)
    return res.status(400).json({ message: 'File content does not match an allowed PDF, JPEG, or PNG type.' });
  if (req.file.size > MAX_ATTACHMENT_SIZE)
    return res.status(413).json({ message: 'Attachments cannot exceed 5 MB.' });

  const storageKey = `${randomUUID()}${detected.extension}`;
  const filePath = path.join(uploadDirectory, storageKey);
  await mkdir(uploadDirectory, { recursive: true });
  await writeFile(filePath, req.file.buffer, { flag: 'wx', mode: 0o600 });

  let attachment;
  try {
    const originalName = req.file.originalname
      .split(/[\\/]/).pop()
      .replace(/[\u0000-\u001f\u007f]/g, '')
      .trim()
      .slice(0, 255) || `attachment${detected.extension}`;
    attachment = await Attachment.create({
      ticket: ticket._id,
      uploadedBy: req.user._id,
      storageKey,
      originalName,
      mimeType: detected.mimeType,
      size: req.file.size
    });
    await recordActivity(ticket._id, req.user._id, 'attachment_added', { attachmentId: attachment.id });
    if (req.user.role === 'customer') {
      if (ticket.assignedTo) {
        await createNotification({
          recipient: ticket.assignedTo,
          actor: req.user._id,
          ticket: ticket._id,
          type: 'customer_reply',
          message: 'A customer added an attachment to your ticket.'
        });
      } else {
        await notifyActiveStaff({
          actorId: req.user._id,
          ticketId: ticket._id,
          type: 'customer_reply',
          message: 'A customer added an attachment to an unassigned ticket.'
        });
      }
    } else {
      await createNotification({
        recipient: ticket.customer,
        actor: req.user._id,
        ticket: ticket._id,
        type: 'staff_reply',
        message: 'Support added an attachment to your ticket.'
      });
    }
  } catch (error) {
    if (attachment) {
      try {
        await Attachment.deleteOne({ _id: attachment._id });
      } catch (cleanupError) {
        console.error('Unable to remove incomplete attachment metadata:', cleanupError.message);
      }
    }
    try {
      await unlink(filePath);
    } catch (cleanupError) {
      if (cleanupError.code !== 'ENOENT') console.error('Unable to remove incomplete attachment:', cleanupError.message);
    }
    throw error;
  }

  res.status(201).json({
    attachment: {
      id: attachment.id,
      originalName: attachment.originalName,
      mimeType: attachment.mimeType,
      size: attachment.size,
      createdAt: attachment.createdAt,
      downloadUrl: `/attachments/${attachment.id}`
    }
  });
}));

router.get('/:id', asyncHandler(async (req, res, next) => {
  const attachment = await Attachment.findById(req.params.id);
  if (!attachment) return res.status(404).json({ message: 'Attachment not found' });
  const ticket = await Ticket.findById(attachment.ticket).select('customer assignedTo status');
  if (!ticket || !canViewTicket(ticket, req.user))
    return res.status(403).json({ message: 'You do not have permission to download this attachment.' });

  const filePath = path.join(uploadDirectory, attachment.storageKey);
  if (path.basename(filePath) !== attachment.storageKey)
    return res.status(400).json({ message: 'Invalid attachment reference.' });
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.download(filePath, attachment.originalName, error => {
    if (!error) return;
    if (error.code === 'ENOENT' && !res.headersSent)
      return res.status(404).json({ message: 'Attachment file not found.' });
    next(error);
  });
}));

router.delete('/:id', allowRoles('admin', 'manager'), asyncHandler(async (req, res) => {
  const attachment = await Attachment.findById(req.params.id);
  if (!attachment) return res.status(404).json({ message: 'Attachment not found' });
  const filePath = path.join(uploadDirectory, attachment.storageKey);
  if (path.basename(filePath) !== attachment.storageKey)
    return res.status(400).json({ message: 'Invalid attachment reference.' });
  await recordActivity(attachment.ticket, req.user._id, 'attachment_removed', { attachmentId: attachment.id });
  await Attachment.deleteOne({ _id: attachment._id });
  try {
    await unlink(filePath);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  res.json({ message: 'Attachment removed.' });
}));

export default router;
