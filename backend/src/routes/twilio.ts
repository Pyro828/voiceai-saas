// backend/src/routes/twilio.ts
import { Router } from 'express';
import twilio from 'twilio';
import { handleIncomingCall, handleCallEnd } from '../services/callService';
import { logger } from '../utils/logger';

export const twilioRoutes = Router();

// Validate all Twilio webhooks
const validateTwilio = twilio.webhook({ validate: process.env.NODE_ENV === 'production' });

// ─── Incoming Call Webhook ────────────────────────────────────────────────
// Twilio hits this when someone calls your business number
twilioRoutes.post('/incoming-call', validateTwilio, async (req, res) => {
  try {
    const { To, From, CallSid } = req.body;
    const twiml = await handleIncomingCall(To, From, CallSid);
    res.type('text/xml').send(twiml);
  } catch (err) {
    logger.error('Incoming call error:', err);
    res.type('text/xml').send(`
      <Response>
        <Say language="de-DE">Es tut mir leid, es ist ein Fehler aufgetreten.</Say>
        <Hangup/>
      </Response>
    `);
  }
});

// ─── Call Status Webhook ─────────────────────────────────────────────────
// Twilio hits this when call status changes (completed, failed, etc.)
twilioRoutes.post('/call-status', validateTwilio, async (req, res) => {
  const { CallSid, CallStatus } = req.body;
  logger.info(`Call status: ${CallSid} → ${CallStatus}`);

  if (CallStatus === 'completed' || CallStatus === 'no-answer' || CallStatus === 'busy') {
    await handleCallEnd(CallSid);
  }

  res.sendStatus(200);
});

// ─── Recording Webhook ───────────────────────────────────────────────────
twilioRoutes.post('/recording', validateTwilio, async (req, res) => {
  const { CallSid, RecordingUrl, RecordingDuration } = req.body;

  const { prisma } = await import('../db/client');
  await prisma.call.update({
    where: { twilioCallSid: CallSid },
    data: { recordingUrl: RecordingUrl },
  });

  res.sendStatus(200);
});
