import { Router } from 'express';
import { prisma } from '../db/client';
export const callRoutes = Router();
callRoutes.get('/', async (req, res) => {
  const { businessId, limit = '50' } = req.query;
  const calls = await prisma.call.findMany({ where: businessId ? { businessId: businessId as string } : {}, orderBy: { startedAt: 'desc' }, take: parseInt(limit as string), include: { business: { select: { name: true } } } });
  res.json(calls);
});
callRoutes.get('/:id', async (req, res) => {
  const call = await prisma.call.findUnique({ where: { id: req.params.id }, include: { appointment: true } });
  if (!call) return res.status(404).json({ error: 'Not found' });
  res.json(call);
});
