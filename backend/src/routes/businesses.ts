// backend/src/routes/businesses.ts
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db/client';
import twilio from 'twilio';
import { validate } from '../middleware/validate';

export const businessRoutes = Router();

const twilioClient = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);

// ─── List all businesses ──────────────────────────────────────────────────
businessRoutes.get('/', async (req, res) => {
  const businesses = await prisma.business.findMany({
    select: {
      id: true, name: true, plan: true, status: true, twilioNumber: true,
      language: true, createdAt: true,
      _count: { select: { calls: true, appointments: true } }
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json(businesses);
});

// ─── Get single business ──────────────────────────────────────────────────
businessRoutes.get('/new', (req, res) => res.json({}));
businessRoutes.get('/:id', async (req, res) => {
  const business = await prisma.business.findUnique({
    where: { id: req.params.id },
    include: {
      knowledgeItems: { orderBy: { type: 'asc' } },
      staffMembers: true,
      calendarConnections: { select: { id: true, provider: true, name: true, calendarId: true } },
      _count: { select: { calls: true, appointments: true } },
    },
  });
  if (!business) return res.status(404).json({ error: 'Not found' });
  res.json(business);
});

// ─── Create business ──────────────────────────────────────────────────────
const createSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  phone: z.string().optional(),
  website: z.string().optional(),
  timezone: z.string().default('Europe/Berlin'),
  language: z.enum(['de', 'en', 'fr', 'es']).default('de'),
  plan: z.enum(['STARTER', 'PRO', 'BUSINESS', 'ENTERPRISE']).default('STARTER'),
  twilioNumber: z.string().optional(),
  voiceId: z.string().optional(),
  aiPersonality: z.string().optional(),
  callGreeting: z.string().optional(),
  transferPhone: z.string().optional(),
});

businessRoutes.post('/', validate(createSchema), async (req, res) => {
  const data = req.body;

  // Auto-generate slug
  const slug = data.name.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-') + '-' + Date.now();

  const business = await prisma.business.create({
    data: { 
  name: data.name,
  slug: `${slug}`,
  email: data.email || '',
  language: data.language || 'de',
  plan: data.plan || 'PRO',
  callGreeting: data.callGreeting,
  aiPersonality: data.aiPersonality,
  transferPhone: data.transferPhone,
  twilioNumber: data.twilioNumber || null,
},
  });

  // If a Twilio number was provided, configure the webhook
 // if (data.twilioNumber) {
//   await configureTwilioWebhook(data.twilioNumber);
// }

  res.status(201).json(business);
});

// ─── Update business ──────────────────────────────────────────────────────
businessRoutes.patch('/:id', async (req, res) => {
  const { id } = req.params;
  const business = await prisma.business.update({
    where: { id },
    data: req.body,
  });

  // Reconfigure webhook if number changed
  if (req.body.twilioNumber) {
    await configureTwilioWebhook(req.body.twilioNumber);
  }

  res.json(business);
});

// ─── Toggle status ────────────────────────────────────────────────────────
businessRoutes.post('/:id/toggle', async (req, res) => {
  const existing = await prisma.business.findUnique({ where: { id: req.params.id } });
  if (!existing) return res.status(404).json({ error: 'Not found' });

  const business = await prisma.business.update({
    where: { id: req.params.id },
    data: { status: existing.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' },
  });
  res.json(business);
});

// ─── Manage knowledge items ───────────────────────────────────────────────
businessRoutes.post('/:id/knowledge', async (req, res) => {
  const item = await prisma.knowledgeItem.create({
    data: { businessId: req.params.id, ...req.body },
  });
  res.status(201).json(item);
});

businessRoutes.put('/:id/knowledge/:itemId', async (req, res) => {
  const item = await prisma.knowledgeItem.update({
    where: { id: req.params.itemId },
    data: req.body,
  });
  res.json(item);
});

businessRoutes.delete('/:id/knowledge/:itemId', async (req, res) => {
  await prisma.knowledgeItem.delete({ where: { id: req.params.itemId } });
  res.sendStatus(204);
});

// ─── Google Calendar OAuth ────────────────────────────────────────────────
businessRoutes.post('/:id/calendar/google/auth-url', async (req, res) => {
  const { google } = await import('googleapis');
  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    `${process.env.BACKEND_URL}/api/businesses/${req.params.id}/calendar/google/callback`
  );
  const url = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: ['https://www.googleapis.com/auth/calendar'],
  });
  res.json({ url });
});

businessRoutes.get('/:id/calendar/google/callback', async (req, res) => {
  const { code } = req.query;
  const { google } = await import('googleapis');
  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    `${process.env.BACKEND_URL}/api/businesses/${req.params.id}/calendar/google/callback`
  );
  const { tokens } = await oauth2Client.getToken(code as string);

  await prisma.calendarConnection.create({
    data: {
      businessId: req.params.id,
      provider: 'GOOGLE',
      calendarId: 'primary',
      name: 'Google Calendar',
      accessToken: tokens.access_token!,
      refreshToken: tokens.refresh_token,
      expiresAt: tokens.expiry_date ? new Date(tokens.expiry_date) : null,
    },
  });

  res.redirect(`${process.env.FRONTEND_URL}/admin/businesses/${req.params.id}?calendar=connected`);
});

// ─── Delete business ──────────────────────────────────────────────────────
businessRoutes.delete('/:id', async (req, res) => {
  await prisma.business.delete({ where: { id: req.params.id } });
  res.sendStatus(204);
});

// ─── Helper ───────────────────────────────────────────────────────────────
async function configureTwilioWebhook(phoneNumber: string) {
  const webhookUrl = `${process.env.BACKEND_URL}/api/twilio/incoming-call`;
  const statusUrl = `${process.env.BACKEND_URL}/api/twilio/call-status`;

  const numbers = await twilioClient.incomingPhoneNumbers.list({ phoneNumber });
  for (const num of numbers) {
    await twilioClient.incomingPhoneNumbers(num.sid).update({
      voiceUrl: webhookUrl,
      voiceMethod: 'POST',
      statusCallback: statusUrl,
      statusCallbackMethod: 'POST',
    });
  }
}
