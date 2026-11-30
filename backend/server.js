import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import connectDB from './config/db.js';
import authRoutes from './routes/auth.js';
import ticketRoutes from './routes/tickets.js';
import userRoutes from './routes/users.js';
import categoryRoutes from './routes/categories.js';
import notificationRoutes from './routes/notifications.js';
import analyticsRoutes from './routes/analytics.js';
import attachmentRoutes from './routes/attachments.js';

const app = express();
if (!process.env.JWT_SECRET?.trim()) {
  throw new Error('JWT_SECRET is missing. Set it in backend/.env before starting the API.');
}

let clientUrl;
try {
  clientUrl = new URL(process.env.CLIENT_URL || 'http://localhost:5173');
} catch {
  throw new Error('CLIENT_URL must be a valid URL.');
}
if (!['http:', 'https:'].includes(clientUrl.protocol)) {
  throw new Error('CLIENT_URL must use HTTP or HTTPS.');
}
const allowedOrigins = [clientUrl.origin];
if (process.env.NODE_ENV === 'production') {
  allowedOrigins.push('https://supportdesk-web.onrender.com');
}
if (clientUrl.hostname === 'localhost' || clientUrl.hostname === '127.0.0.1') {
  const alternateHost = clientUrl.hostname === 'localhost' ? '127.0.0.1' : 'localhost';
  allowedOrigins.push(`${clientUrl.protocol}//${alternateHost}${clientUrl.port ? `:${clientUrl.port}` : ''}`);
}
app.use(helmet());
app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: '1mb' }));
app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many requests. Please try again later.' }
}));
const healthCheck = (_req, res) => res.json({ status: 'ok', message: 'Customer Support API is running' });
app.get('/', healthCheck);
app.get('/api/health', healthCheck);
app.use('/api/auth', authRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/users', userRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/attachments', attachmentRoutes);
app.use((_req, res) => res.status(404).json({ message: 'Route not found' }));
app.use((error, _req, res, next) => {
  if (res.headersSent) return next(error);
  const status = error.code === 11000
    ? 409
    : error.name === 'MulterError' && error.code === 'LIMIT_FILE_SIZE'
      ? 413
      : error.name === 'MulterError'
        ? 400
    : ['ValidationError', 'CastError'].includes(error.name)
      ? 400
      : Number.isInteger(error.status) && error.status >= 400 && error.status < 500
        ? error.status
        : 500;
  if (status >= 500) console.error(error);
  res.status(status).json({
    message: status === 500
      ? 'Internal server error'
      : error.code === 11000
        ? 'A record with that value already exists.'
        : error.message
  });
});

const port = process.env.PORT || 5000;
connectDB()
  .then(() => app.listen(port, () => console.log(`API running on port ${port}`)))
  .catch(error => {
    console.error('Backend startup failed:', error.message);
    process.exit(1);
  });
