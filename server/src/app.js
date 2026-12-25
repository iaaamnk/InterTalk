import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import authRoutes from './routes/auth.js';
import applicationRoutes from './routes/applications.js';
import { createAssistantRouter } from './routes/assistant.js';
import { notFound, errorHandler } from './middleware/errors.js';

const createLimiter = limit => rateLimit({ windowMs: 15 * 60 * 1000, limit, standardHeaders: 'draft-7', legacyHeaders: false });

// Factory creates an isolated Express app instance (used directly by tests with mocked fetch).
export function createApp({ fetchImpl = fetch } = {}) {
  const app = express();
  app.use(helmet());
  app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
  app.use(express.json({ limit: '20kb' }));
  if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));
  app.use('/api/auth', createLimiter(100));
  app.get('/api/health', (req, res) => res.json({ status: 'ok', service: 'frigga-cloud-api' }));
  app.use('/api/auth', authRoutes);
  app.use('/api/applications', applicationRoutes);
  app.use('/api/assistant', createLimiter(30), createAssistantRouter({ fetchImpl }));
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

export default createApp();
