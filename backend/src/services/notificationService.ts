const MAX_CONCURRENT_PER_BUSINESS = 3;
const CALL_TIMEOUT_MS = 3600_000;
const activeCallsMap = new Map<string, Map<string, number>>();

export async function tryAcquireCallSlot(businessId: string, callSid: string) {
  cleanupExpired(businessId);
  const current = activeCallsMap.get(businessId)?.size ?? 0;
  if (current >= MAX_CONCURRENT_PER_BUSINESS) return { allowed: false, currentCount: current, maxCount: MAX_CONCURRENT_PER_BUSINESS };
  if (!activeCallsMap.has(businessId)) activeCallsMap.set(businessId, new Map());
  activeCallsMap.get(businessId)!.set(callSid, Date.now());
  return { allowed: true, currentCount: current + 1, maxCount: MAX_CONCURRENT_PER_BUSINESS };
}

export async function releaseCallSlot(businessId: string, callSid: string) {
  activeCallsMap.get(businessId)?.delete(callSid);
}

export async function getActiveCallCount(businessId: string) {
  cleanupExpired(businessId);
  return activeCallsMap.get(businessId)?.size ?? 0;
}

export async function getAllBusinessCallStatus() {
  const result: Record<string, any> = {};
  for (const [id, calls] of activeCallsMap) {
    result[id] = { active: calls.size, max: MAX_CONCURRENT_PER_BUSINESS };
  }
  return result;
}

function cleanupExpired(businessId: string) {
  const calls = activeCallsMap.get(businessId);
  if (!calls) return;
  const now = Date.now();
  for (const [sid, ts] of calls) if (now - ts > CALL_TIMEOUT_MS) calls.delete(sid);
}