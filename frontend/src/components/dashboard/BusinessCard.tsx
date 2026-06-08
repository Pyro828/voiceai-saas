import Link from 'next/link';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { PlanBadge } from '@/components/ui/PlanBadge';
import { Phone } from 'lucide-react';
export function BusinessCard({ business }: { business: any }) {
  return (
    <Link href={`/admin/businesses/${business.id}`} className="block bg-white border border-gray-100 rounded-2xl p-5 hover:border-gray-200 hover:shadow-sm transition-all">
      <div className="flex items-center gap-3 mb-3">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 flex items-center justify-center text-white font-semibold text-sm">{business.name[0]}</div>
        <div className="flex-1 min-w-0"><div className="font-medium text-gray-900 truncate text-sm">{business.name}</div><div className="flex gap-1.5 mt-0.5"><StatusBadge status={business.status}/><PlanBadge plan={business.plan}/></div></div>
      </div>
      {business.twilioNumber && <div className="flex items-center gap-1.5 text-xs text-gray-400 font-mono"><Phone size={11}/>{business.twilioNumber}</div>}
      <div className="flex gap-4 mt-3 pt-3 border-t border-gray-50 text-xs text-gray-400"><span>{business._count?.calls??0} Anrufe</span><span>{business._count?.appointments??0} Termine</span></div>
    </Link>
  );
}
