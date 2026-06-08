// backend/src/services/callService.ts
// THE CORE: Handles live AI phone conversations

import OpenAI from 'openai';
import twilio from 'twilio';
import { prisma } from '../db/client';
import { transcribeAudio } from './whisperService';
import { synthesizeSpeech } from './elevenLabsService';
import { detectSpam } from './spamDetection';
import { handleAppointmentIntent } from './appointmentService';
import { sendSmsConfirmation } from './notificationService';
import { logger } from '../utils/logger';
import type { Business, KnowledgeItem } from '@prisma/client';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const twilioClient = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);

// In-memory session store for active calls (Redis in production)
const activeSessions = new Map<string, CallSession>();

interface CallSession {
  callSid: string;
  businessId: string;
  business: Business & { knowledgeItems: KnowledgeItem[] };
  callerPhone: string;
  messages: OpenAI.ChatCompletionMessageParam[];
  transcript: TranscriptLine[];
  startedAt: Date;
  language: string;
  wsClients: Set<any>;  // Dashboard WebSocket clients watching this call
}

interface TranscriptLine {
  speaker: 'caller' | 'ai';
  text: string;
  timestamp: Date;
}

// ─── Called when Twilio first receives a call ─────────────────────────────

export async function handleIncomingCall(toPhone: string, fromPhone: string, callSid: string) {
  logger.info(`Incoming call: ${fromPhone} → ${toPhone} [${callSid}]`);

  // 1. Find which business this number belongs to
  const business = await prisma.business.findUnique({
    where: { twilioNumber: toPhone, status: 'ACTIVE' },
    include: { knowledgeItems: { where: { isActive: true }, orderBy: { priority: 'desc' } } },
  });

  if (!business) {
    logger.warn(`No active business found for ${toPhone}`);
    return buildTwiML('<Say language="de-DE">Diese Nummer ist momentan nicht verfügbar.</Say>');
  }

  // 2. Spam detection (fast, before KI startup)
  const spamScore = await detectSpam(fromPhone, callSid);
  if (spamScore > 0.85) {
    logger.info(`Spam call blocked: ${fromPhone} (score: ${spamScore})`);
    await logCall(callSid, business.id, fromPhone, toPhone, 'SPAM', spamScore);
    return buildTwiML('<Reject/>');
  }

  // 3. Init session
  const systemPrompt = buildSystemPrompt(business);
  const session: CallSession = {
    callSid,
    businessId: business.id,
    business,
    callerPhone: fromPhone,
    messages: [{ role: 'system', content: systemPrompt }],
    transcript: [],
    startedAt: new Date(),
    language: business.language,
    wsClients: new Set(),
  };
  activeSessions.set(callSid, session);

  // 4. Create call record in DB
  await prisma.call.create({
    data: {
      twilioCallSid: callSid,
      businessId: business.id,
      callerPhone: fromPhone,
      calledPhone: toPhone,
      startedAt: new Date(),
      status: 'ACTIVE',
      spamScore,
    },
  });

  // 5. Return TwiML to start media stream (audio ↔ backend WebSocket)
  const greeting = business.callGreeting || `Willkommen bei ${business.name}. Wie kann ich Ihnen helfen?`;
  const greetingAudio = await synthesizeSpeech(greeting, business.voiceId);

  return buildStreamTwiML(callSid, greetingAudio, greeting);
}

// ─── Called for each chunk of caller speech ──────────────────────────────

export async function processCallerSpeech(callSid: string, audioChunk: Buffer): Promise<Buffer> {
  const session = activeSessions.get(callSid);
  if (!session) throw new Error(`No session for ${callSid}`);

  // 1. Speech → Text (Whisper)
  const callerText = await transcribeAudio(audioChunk, session.language);
  if (!callerText || callerText.trim().length < 2) return Buffer.alloc(0);

  // 2. Append to transcript
  const callerLine: TranscriptLine = { speaker: 'caller', text: callerText, timestamp: new Date() };
  session.transcript.push(callerLine);

  // 3. Broadcast to dashboard WebSocket clients
  broadcastToWatchers(session, { type: 'transcript', line: callerLine });

  // 4. Detect intent for appointment handling
  const intentResult = await detectIntent(callerText, session.messages);

  // 5. If appointment intent: handle separately with calendar logic
  if (intentResult.isAppointment && intentResult.confidence > 0.75) {
    const appointmentResponse = await handleAppointmentIntent(session, callerText, intentResult);
    if (appointmentResponse) {
      return await deliverAIResponse(session, appointmentResponse);
    }
  }

  // 6. Check if transfer needed
  if (intentResult.needsHuman) {
    return await handleTransfer(session);
  }

  // 7. Standard GPT-4o response
  session.messages.push({ role: 'user', content: callerText });
  const aiText = await getGPTResponse(session.messages, session.business);

  return await deliverAIResponse(session, aiText);
}

async function deliverAIResponse(session: CallSession, text: string): Promise<Buffer> {
  // Append to messages & transcript
  session.messages.push({ role: 'assistant', content: text });
  const aiLine: TranscriptLine = { speaker: 'ai', text, timestamp: new Date() };
  session.transcript.push(aiLine);

  // Broadcast to dashboard
  broadcastToWatchers(session, { type: 'transcript', line: aiLine });

  // Text → Speech (ElevenLabs)
  return await synthesizeSpeech(text, session.business.voiceId);
}

// ─── Called when call ends ───────────────────────────────────────────────

export async function handleCallEnd(callSid: string) {
  const session = activeSessions.get(callSid);
  if (!session) return;

  const endedAt = new Date();
  const durationSec = Math.round((endedAt.getTime() - session.startedAt.getTime()) / 1000);

  // Generate AI summary
  const summary = await generateCallSummary(session);

  // Update DB
  await prisma.call.update({
    where: { twilioCallSid: callSid },
    data: {
      endedAt,
      durationSec,
      transcript: session.transcript as any,
      summary,
      status: 'COMPLETED',
    },
  });

  // Cleanup
  activeSessions.delete(callSid);
  broadcastToWatchers(session, { type: 'call_ended', summary });
  logger.info(`Call ended: ${callSid} (${durationSec}s)`);
}

// ─── System Prompt Builder ───────────────────────────────────────────────

function buildSystemPrompt(business: Business & { knowledgeItems: KnowledgeItem[] }): string {
  const hours = business.knowledgeItems.filter(i => i.type === 'OPENING_HOURS').map(i => i.answer).join('\n');
  const services = business.knowledgeItems.filter(i => i.type === 'SERVICE').map(i => `- ${i.answer}`).join('\n');
  const pricing = business.knowledgeItems.filter(i => i.type === 'PRICING').map(i => `- ${i.answer}`).join('\n');
  const faqs = business.knowledgeItems.filter(i => i.type === 'FAQ').map(i => `Q: ${i.question}\nA: ${i.answer}`).join('\n\n');
  const rules = business.knowledgeItems.filter(i => i.type === 'RULE').map(i => `- ${i.answer}`).join('\n');
  const info = business.knowledgeItems.filter(i => i.type === 'INFO').map(i => `- ${i.answer}`).join('\n');

  return `Du bist der freundliche KI-Telefonassistent von "${business.name}".

PERSÖNLICHKEIT:
${business.aiPersonality || 'Freundlich, professionell, hilfsbereit und klar. Kurze Antworten (1-2 Sätze). Antworte immer auf ' + business.language + '.'}

ÖFFNUNGSZEITEN:
${hours || 'Nicht hinterlegt'}

DIENSTLEISTUNGEN:
${services || 'Nicht hinterlegt'}

PREISE:
${pricing || 'Nicht hinterlegt'}

ALLGEMEINE INFOS:
${info || 'Nicht hinterlegt'}

HÄUFIGE FRAGEN:
${faqs || 'Nicht hinterlegt'}

REGELN:
${rules || ''}
- Halte Antworten kurz (max. 2 Sätze), du sprichst am Telefon
- Bei Terminwünschen: frage nach Datum, Uhrzeit und Dienstleistung
- Sage TRANSFER wenn du den Anrufer an einen Menschen weiterleiten musst
- Sage SPAM wenn es sich um einen Werbeanruf handelt
- Nenne keine Preise, die du nicht kennst

NOTFALL-WEITERLEITUNG bei:
- Medizinischen Notfällen
- Sehr verärgerten Kunden
- Fragen, die du nicht beantworten kannst
- Expliziter Anfrage nach einem Menschen`;
}

// ─── GPT-4o response ─────────────────────────────────────────────────────

async function getGPTResponse(
  messages: OpenAI.ChatCompletionMessageParam[],
  business: Business
): Promise<string> {
  const response = await openai.chat.completions.create({
    model: 'gpt-4o',
    messages,
    max_tokens: 150,
    temperature: 0.7,
  });
  return response.choices[0].message.content || 'Entschuldigung, ich habe das nicht verstanden.';
}

// ─── Intent Detection ────────────────────────────────────────────────────

async function detectIntent(text: string, messages: OpenAI.ChatCompletionMessageParam[]) {
  const response = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      {
        role: 'system',
        content: 'Classify caller intent. Respond ONLY with JSON: {"intent": "booking|cancel|reschedule|info|complaint|spam|other", "isAppointment": bool, "needsHuman": bool, "confidence": 0-1, "details": {}}'
      },
      { role: 'user', content: `Caller said: "${text}"` }
    ],
    max_tokens: 100,
    temperature: 0,
  });

  try {
    const raw = response.choices[0].message.content || '{}';
    return JSON.parse(raw.replace(/```json|```/g, '').trim());
  } catch {
    return { intent: 'other', isAppointment: false, needsHuman: false, confidence: 0 };
  }
}

// ─── Call Summary ────────────────────────────────────────────────────────

async function generateCallSummary(session: CallSession): Promise<string> {
  const transcriptText = session.transcript
    .map(l => `${l.speaker === 'ai' ? 'KI' : 'Anrufer'}: ${l.text}`)
    .join('\n');

  const response = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: 'Erstelle eine kurze Gesprächszusammenfassung (3-4 Sätze) auf Deutsch. Erwähne: Anliegen, Ergebnis, offene Punkte.' },
      { role: 'user', content: transcriptText }
    ],
    max_tokens: 200,
  });
  return response.choices[0].message.content || '';
}

// ─── Human Transfer ──────────────────────────────────────────────────────

async function handleTransfer(session: CallSession): Promise<Buffer> {
  const { business } = session;
  if (!business.transferPhone) {
    return await synthesizeSpeech(
      'Leider kann ich Ihnen gerade nicht weiterhelfen. Bitte versuchen Sie es später erneut.',
      business.voiceId
    );
  }

  await prisma.call.update({
    where: { twilioCallSid: session.callSid },
    data: { wasTransferred: true, status: 'TRANSFERRED' },
  });

  const text = 'Ich verbinde Sie jetzt mit einem unserer Mitarbeiter. Einen Moment bitte.';
  await twilioClient.calls(session.callSid).update({
    twiml: `<Response><Say language="de-DE">${text}</Say><Dial>${business.transferPhone}</Dial></Response>`,
  });

  return await synthesizeSpeech(text, business.voiceId);
}

// ─── Helpers ─────────────────────────────────────────────────────────────

function broadcastToWatchers(session: CallSession, data: object) {
  const msg = JSON.stringify(data);
  session.wsClients.forEach(client => {
    try { client.send(msg); } catch {}
  });
}

export function addWatcher(callSid: string, ws: any) {
  const session = activeSessions.get(callSid);
  if (session) session.wsClients.add(ws);
}

export function removeWatcher(callSid: string, ws: any) {
  const session = activeSessions.get(callSid);
  if (session) session.wsClients.delete(ws);
}

function buildTwiML(content: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?><Response>${content}</Response>`;
}

function buildStreamTwiML(callSid: string, greetingAudio: Buffer, greetingText: string): string {
  const wsUrl = `wss://${process.env.HOST}/ws/call/${callSid}`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say language="de-DE">${greetingText}</Say>
  <Connect>
    <Stream url="${wsUrl}" track="inbound_track">
      <Parameter name="callSid" value="${callSid}"/>
    </Stream>
  </Connect>
</Response>`;
}

async function logCall(callSid: string, businessId: string, from: string, to: string, status: string, spamScore: number) {
  await prisma.call.create({
    data: { twilioCallSid: callSid, businessId, callerPhone: from, calledPhone: to, startedAt: new Date(), endedAt: new Date(), status: status as any, spamScore },
  });
}
