import { prisma } from '../db/client';
import { logger } from '../utils/logger';

export async function findBusinessByCalledNumber(toNumber: string) {
  const normalized = toNumber.replace(/\s/g, '');
  const business = await prisma.business.findFirst({
    where: { twilioNumber: normalized, status: 'ACTIVE' },
    include: { knowledgeItems: { where: { isActive: true } } },
  });
  if (!business) logger.warn(`Kein Unternehmen für: ${normalized}`);
  return business;
}

export async function getNumberPoolStatus() {
  const businesses = await prisma.business.findMany({
    where: { twilioNumber: { not: null } },
    select: { id: true, name: true, twilioNumber: true, status: true, _count: { select: { calls: true } } },
  });
  return { totalNumbers: businesses.length, assignments: businesses };
}