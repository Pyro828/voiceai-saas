import { prisma } from '../db/client';
export async function detectSpam(phone: string, callSid: string): Promise<number> {
  const spamPrefixes = ['0800', '0900', '+1900'];
  if (spamPrefixes.some(p => phone.startsWith(p))) return 0.95;
  const oneHourAgo = new Date(Date.now() - 3600_000);
  const recentCalls = await prisma.call.count({ where: { callerPhone: phone, startedAt: { gte: oneHourAgo } } });
  if (recentCalls > 5) return 0.9;
  return 0;
}
