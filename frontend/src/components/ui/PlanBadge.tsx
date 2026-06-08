export function PlanBadge({ plan }: { plan: string }) {
  const map: Record<string,string> = { STARTER:'bg-gray-100 text-gray-600', PRO:'bg-blue-100 text-blue-700', BUSINESS:'bg-violet-100 text-violet-700', ENTERPRISE:'bg-amber-100 text-amber-700' };
  return <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${map[plan]||map.STARTER}`}>{plan}</span>;
}
