// backend/src/services/appointmentService.ts
// Handles booking, rescheduling, cancellation + Google Calendar sync

import { google } from 'googleapis';
import { prisma } from '../db/client';
import { sendSmsConfirmation, sendEmailConfirmation } from './notificationService';
import type { CallSession } from './callService';

const SLOT_DURATION_MIN = 30;

// ─── Main intent handler ──────────────────────────────────────────────────

export async function handleAppointmentIntent(
  session: CallSession,
  callerText: string,
  intent: any
): Promise<string | null> {
  const { intent: intentType } = intent;

  switch (intentType) {
    case 'booking':    return await handleBooking(session, callerText);
    case 'cancel':     return await handleCancellation(session, callerText);
    case 'reschedule': return await handleReschedule(session, callerText);
    default:           return null;
  }
}

// ─── Booking flow ────────────────────────────────────────────────────────

async function handleBooking(session: CallSession, callerText: string): Promise<string> {
  // Extract date/time/service from text via GPT
  const extracted = await extractAppointmentDetails(callerText, session.messages);

  if (!extracted.date || !extracted.time) {
    return 'Gerne buche ich einen Termin für Sie. An welchem Tag und zu welcher Uhrzeit möchten Sie kommen?';
  }

  const requestedDt = parseDateTime(extracted.date, extracted.time);
  if (!requestedDt) {
    return 'Entschuldigung, ich konnte das Datum nicht verstehen. Können Sie das wiederholen?';
  }

  // Check availability
  const isAvailable = await checkAvailability(session.businessId, requestedDt);
  if (!isAvailable) {
    const alternatives = await findNextAvailableSlots(session.businessId, requestedDt, 3);
    if (alternatives.length === 0) {
      return 'Leider sind in dieser Woche keine Termine frei. Soll ich Sie für nächste Woche vormerken?';
    }
    const altText = alternatives.map(d => formatDateTime(d)).join(', ');
    return `Dieser Termin ist leider belegt. Wie wäre es mit: ${altText}?`;
  }

  // Create appointment
  const appointment = await prisma.appointment.create({
    data: {
      businessId: session.businessId,
      callerPhone: session.callerPhone,
      callerName: extracted.name,
      datetime: requestedDt,
      durationMin: SLOT_DURATION_MIN,
      service: extracted.service,
      status: 'CONFIRMED',
    },
  });

  // Sync to Google Calendar
  await syncToGoogleCalendar(session.businessId, appointment);

  // Send SMS/Email confirmation
  await sendSmsConfirmation(session.callerPhone, {
    businessName: session.business.name,
    datetime: requestedDt,
    service: extracted.service,
  });

  return `Perfekt! Ihr Termin am ${formatDateTime(requestedDt)} ist bestätigt. Sie erhalten gleich eine SMS-Bestätigung. Auf Wiederhören!`;
}

// ─── Cancellation flow ───────────────────────────────────────────────────

async function handleCancellation(session: CallSession, callerText: string): Promise<string> {
  const existing = await prisma.appointment.findFirst({
    where: {
      businessId: session.businessId,
      callerPhone: session.callerPhone,
      status: 'CONFIRMED',
      datetime: { gte: new Date() },
    },
    orderBy: { datetime: 'asc' },
  });

  if (!existing) {
    return 'Ich konnte keinen bevorstehenden Termin für Ihre Nummer finden. Haben Sie die Buchung unter einer anderen Nummer gemacht?';
  }

  await prisma.appointment.update({
    where: { id: existing.id },
    data: { status: 'CANCELLED' },
  });

  // Remove from Google Calendar
  await cancelGoogleCalendarEvent(session.businessId, existing.externalEventId);

  return `Ihr Termin am ${formatDateTime(existing.datetime)} wurde erfolgreich abgesagt. Auf Wiederhören!`;
}

// ─── Reschedule flow ─────────────────────────────────────────────────────

async function handleReschedule(session: CallSession, callerText: string): Promise<string> {
  const existing = await prisma.appointment.findFirst({
    where: {
      businessId: session.businessId,
      callerPhone: session.callerPhone,
      status: 'CONFIRMED',
      datetime: { gte: new Date() },
    },
    orderBy: { datetime: 'asc' },
  });

  if (!existing) {
    return 'Ich konnte keinen bevorstehenden Termin für Ihre Nummer finden.';
  }

  const extracted = await extractAppointmentDetails(callerText, session.messages);
  if (!extracted.date || !extracted.time) {
    return `Ihr aktueller Termin ist am ${formatDateTime(existing.datetime)}. Auf welchen Termin möchten Sie umbuchen?`;
  }

  const newDt = parseDateTime(extracted.date, extracted.time);
  if (!newDt || !(await checkAvailability(session.businessId, newDt))) {
    return 'Dieser Termin ist leider nicht verfügbar. Welche Alternative würde Ihnen passen?';
  }

  await prisma.appointment.update({
    where: { id: existing.id },
    data: { datetime: newDt, status: 'RESCHEDULED' },
  });

  await syncToGoogleCalendar(session.businessId, { ...existing, datetime: newDt });

  return `Ihr Termin wurde auf ${formatDateTime(newDt)} umgebucht. Auf Wiederhören!`;
}

// ─── Google Calendar ─────────────────────────────────────────────────────

async function getGoogleCalendarClient(businessId: string) {
  const conn = await prisma.calendarConnection.findFirst({
    where: { businessId, provider: 'GOOGLE' },
  });
  if (!conn) return null;

  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );
  oauth2Client.setCredentials({
    access_token: conn.accessToken,
    refresh_token: conn.refreshToken,
  });

  // Auto-refresh token if expired
  oauth2Client.on('tokens', async (tokens) => {
    if (tokens.access_token) {
      await prisma.calendarConnection.update({
        where: { id: conn.id },
        data: { accessToken: tokens.access_token, expiresAt: new Date(tokens.expiry_date!) },
      });
    }
  });

  return google.calendar({ version: 'v3', auth: oauth2Client });
}

async function syncToGoogleCalendar(businessId: string, appointment: any) {
  const calendar = await getGoogleCalendarClient(businessId);
  if (!calendar) return;

  const conn = await prisma.calendarConnection.findFirst({ where: { businessId, provider: 'GOOGLE' } });
  const endDt = new Date(appointment.datetime);
  endDt.setMinutes(endDt.getMinutes() + (appointment.durationMin || 30));

  const event = await calendar.events.insert({
    calendarId: conn!.calendarId,
    requestBody: {
      summary: `${appointment.callerName || appointment.callerPhone} – ${appointment.service || 'Termin'}`,
      description: `Gebucht via VoiceAI\nTelefon: ${appointment.callerPhone}`,
      start: { dateTime: appointment.datetime.toISOString() },
      end: { dateTime: endDt.toISOString() },
    },
  });

  // Save external event ID
  await prisma.appointment.update({
    where: { id: appointment.id },
    data: { externalEventId: event.data.id },
  });
}

async function cancelGoogleCalendarEvent(businessId: string, eventId: string | null) {
  if (!eventId) return;
  const calendar = await getGoogleCalendarClient(businessId);
  if (!calendar) return;
  const conn = await prisma.calendarConnection.findFirst({ where: { businessId, provider: 'GOOGLE' } });
  await calendar.events.delete({ calendarId: conn!.calendarId, eventId });
}

// ─── Availability check ───────────────────────────────────────────────────

async function checkAvailability(businessId: string, datetime: Date): Promise<boolean> {
  const existing = await prisma.appointment.findFirst({
    where: {
      businessId,
      datetime: {
        gte: new Date(datetime.getTime() - 30 * 60_000),
        lt: new Date(datetime.getTime() + 30 * 60_000),
      },
      status: { in: ['CONFIRMED', 'RESCHEDULED'] },
    },
  });
  return !existing;
}

async function findNextAvailableSlots(businessId: string, from: Date, count: number): Promise<Date[]> {
  const slots: Date[] = [];
  const check = new Date(from);
  check.setHours(9, 0, 0, 0);

  while (slots.length < count) {
    check.setMinutes(check.getMinutes() + 30);
    if (check.getHours() >= 18) {
      check.setDate(check.getDate() + 1);
      check.setHours(9, 0, 0, 0);
    }
    if (await checkAvailability(businessId, check)) {
      slots.push(new Date(check));
    }
  }
  return slots;
}

// ─── Helpers ─────────────────────────────────────────────────────────────

async function extractAppointmentDetails(text: string, history: any[]) {
  const { default: OpenAI } = await import('openai');
  const openai = new OpenAI();

  const response = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      {
        role: 'system',
        content: `Extract appointment details from text. Today is ${new Date().toLocaleDateString('de-DE')}.
Respond ONLY with JSON: {"date": "YYYY-MM-DD|null", "time": "HH:MM|null", "service": "string|null", "name": "string|null"}`
      },
      { role: 'user', content: text }
    ],
    max_tokens: 80,
    temperature: 0,
  });

  try {
    const raw = response.choices[0].message.content || '{}';
    return JSON.parse(raw.replace(/```json|```/g, '').trim());
  } catch {
    return { date: null, time: null, service: null, name: null };
  }
}

function parseDateTime(date: string, time: string): Date | null {
  try {
    const dt = new Date(`${date}T${time}:00`);
    return isNaN(dt.getTime()) ? null : dt;
  } catch { return null; }
}

function formatDateTime(dt: Date): string {
  return dt.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
}
