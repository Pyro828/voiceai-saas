import { Router } from 'express';
import { prisma } from '../db/client';
export const analyticsRoutes = Router();
analyticsRoutes.get('/overview', async (req, res) => {
  const today = new Date(); today.setHours(0,0,0,0);
  const [callsToday, apptToday, spamToday, businesses] = await Promise.all([
    prisma.call.count({ where: { startedAt: { gte: today } } }),
    prisma.appointment.count({ where: { createdAt: { gte: today }, status: { not: 'CANCELLED' } } }),
    prisma.call.count({ where: { startedAt: { gte: today }, status: 'SPAM' } }),
    prisma.business.findMany({ select: { plan: true, status: true } }),
  ]);
  const planPrices: any = { STARTER: 49, PRO: 129, BUSINESS: 299, ENTERPRISE: 0 };
  const mrr = businesses.filter((b:any) => b.status === 'ACTIVE').reduce((s:number, b:any) => s + (planPrices[b.plan]||0), 0);
  res.json({ totalCallsToday: callsToday, appointmentsToday: apptToday, spamToday, mrr });
});
analyticsRoutes.get('/business/:id', async (req, res) => {
  const days = await prisma.analyticsDaily.findMany({ where: { businessId: req.params.id }, orderBy: { date: 'desc' }, take: 30 });
  res.json(days);
});
