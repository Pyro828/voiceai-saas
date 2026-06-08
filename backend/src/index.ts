import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import rateLimit from 'express-rate-limit';

import { telnyxRoutes } from './routes/telnyx';
import { businessRoutes } from './routes/businesses';
import { callRoutes } from './routes/calls';
import { appointmentRoutes } from './routes/appointments';
import { analyticsRoutes } from './routes/analytics';
import { stripeRoutes } from './routes/stripe';
import { adminRoutes } from './routes/admin';

import { handleCallWebSocket } from './services/callWebSocket';
import { requireAdmin } from './middleware/auth';
import { logger } from './utils/logger';
import { startCronJobs } from './workers/cron';

const app = express();
const server = createServer(app);

app.use(helmet());
app.use(cors({
  origin: ['http://localhost:3000', 'http://localhost:3001', process.env.FRONTEND_URL || ''],
  credentials: true,
}));

app.use('/api/stripe/webhook', express.raw({ type: 'application/json' }));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

const limiter = rateLimit({ windowMs: 60_000, max: 100 });
app.use('/api/', limiter);

app.use('/api/telnyx', telnyxRoutes);
app.use('/api/stripe', stripeRoutes);

app.use('/api/businesses', requireAdmin, businessRoutes);
app.use('/api/calls', requireAdmin, callRoutes);
app.use('/api/appointments', requireAdmin, appointmentRoutes);
app.use('/api/analytics', requireAdmin, analyticsRoutes);
app.use('/api/admin', requireAdmin, adminRoutes);

app.get('/health', (_, res) => res.json({ status: 'ok', ts: new Date() }));

const wss = new WebSocketServer({ server, path: '/ws/call' });
wss.on('connection', (ws, req) => {
  const callSid = req.url?.split('/').pop();
  if (callSid) handleCallWebSocket(ws, callSid);
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  logger.info(`VoiceAI Backend running on port ${PORT}`);
  startCronJobs();
});

export default app;