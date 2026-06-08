export function StatusBadge({ status }: { status: string }) {
  const map: Record<string,string> = { ACTIVE:'bg-green-100 text-green-700', INACTIVE:'bg-gray-100 text-gray-600', SUSPENDED:'bg-red-100 text-red-700', TRIAL:'bg-yellow-100 text-yellow-700' };
  return <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${map[status]||map.INACTIVE}`}>{status}</span>;
}
