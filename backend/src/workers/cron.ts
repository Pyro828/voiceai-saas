// backend/src/workers/cron.ts
import cron from 'node-cron';
import { prisma } from '../db/client';
import { sendAppointmentReminder } from '../services/notificationService';
import { logger } from '../utils/logger';

export function startCronJobs() {
  // ─── Daily analytics aggregation (every night at 00:05) ─────────────────
  cron.schedule('5 0 * * *', async () => {
    logger.info('Running daily analytics aggregation...');
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    yesterday.setHours(0, 0, 0, 0);
    const today = new Date(yesterday);
    today.setDate(today.getDate() + 1);

    const businesses = await prisma.business.findMany({ select: { id: true } });

    for (const biz of businesses) {
      const [calls, appointments] = await Promise.all([
        prisma.call.findMany({
          where: { businessId: biz.id, startedAt: { gte: yesterday, lt: today } },
          select: { status: true, durationSec: true },
        }),
        prisma.appointment.findMany({
          where: { businessId: biz.id, createdAt: { gte: yesterday, lt: today } },
          select: { status: true },
        }),
      ]);

      const completed = calls.filter(c => c.status === 'COMPLETED');
      const avgDur = completed.length ? Math.round(completed.reduce((a, c) => a + (c.durationSec || 0), 0) / completed.length) : null;
      const booked = appointments.filter(a => a.status !== 'CANCELLED').length;

      await prisma.analyticsDaily.upsert({
        where: { businessId_date: { businessId: biz.id, date: yesterday } },
        create: {
          businessId: biz.id,
          date: yesterday,
          callsTotal: calls.length,
          callsCompleted: completed.length,
          callsTransferred: calls.filter(c => c.status === 'TRANSFERRED').length,
          callsSpam: calls.filter(c => c.status === 'SPAM').length,
          callsMissed: calls.filter(c => c.status === 'MISSED').length,
          appointmentsBooked: booked,
          appointmentsCancelled: appointments.filter(a => a.status === 'CANCELLED').length,
          avgDurationSec: avgDur,
          conversionRate: calls.length > 0 ? booked / calls.length : null,
        },
        update: {},
      });
    }

    logger.info('Analytics aggregation complete');
  });

  // ─── Appointment reminders (every morning at 09:00) ──────────────────────
  cron.schedule('0 9 * * *', async () => {
    logger.info('Sending appointment reminders...');
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);
    const dayAfter = new Date(tomorrow);
    dayAfter.setDate(dayAfter.getDate() + 1);

    const appointments = await prisma.appointment.findMany({
      where: {
        datetime: { gte: tomorrow, lt: dayAfter },
        status: 'CONFIRMED',
        smsSent: false,
      },
    });

    for (const appt of appointments) {
      try {
        await sendAppointmentReminder(appt.id);
        await prisma.appointment.update({ where: { id: appt.id }, data: { smsSent: true } });
      } catch (err) {
        logger.error(`Reminder failed for ${appt.id}:`, err);
      }
    }
  });
}
