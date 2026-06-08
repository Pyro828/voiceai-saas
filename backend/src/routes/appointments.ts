import { Router } from 'express';
import { prisma } from '../db/client';
export const appointmentRoutes = Router();
appointmentRoutes.get('/', async (req, res) => {
  const { businessId } = req.query;
  const appts = await prisma.appointment.findMany({ where: businessId ? { businessId: businessId as string } : {}, orderBy: { datetime: 'asc' }, include: { business: { select: { name: true } }, staffMember: true } });
  res.json(appts);
});
appointmentRoutes.patch('/:id', async (req, res) => {
  const appt = await prisma.appointment.update({ where: { id: req.params.id }, data: req.body });
  res.json(appt);
});
