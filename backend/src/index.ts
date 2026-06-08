import { Router } from 'express';
import { prisma } from '../db/client';

export const adminRoutes = Router();

adminRoutes.get('/stats', async (req, res) => {
  const [totalBusinesses, activeBusinesses, totalCalls, totalAppointments] = await Promise.all([
    prisma.business.count(),
    prisma.business.count({ where: { status: 'ACTIVE' } }),
    prisma.call.count(),
    prisma.appointment.count(),
  ]);
  res.json({ totalBusinesses, activeBusinesses, totalCalls, totalAppointments });
});