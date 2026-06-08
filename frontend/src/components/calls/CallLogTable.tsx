'use client';
import useSWR from 'swr';
import { fetcher } from '@/lib/utils';
const statusColors: Record<string,string> = { COMPLETED:'bg-green-100 text-green-700', SPAM:'bg-red-100 text-red-600', TRANSFERRED:'bg-orange-100 text-orange-600', MISSED:'bg-gray-100 text-gray-600' };
export function CallLogTable({ businessId }: { businessId:string }) {
  const { data } = useSWR(`/api/calls?businessId=${businessId}&limit=50`, fetcher);
  return (
    <div><h2 className="text-sm font-medium text-gray-700 mb-4">Anrufliste</h2>
    <div className="space-y-2">{data?.map((call:any)=>(<div key={call.id} className="bg-white border border-gray-100 rounded-xl p-3 flex items-center gap-4"><div className="flex-1"><div className="text-sm font-medium text-gray-900 font-mono">{call.callerPhone}</div><div className="text-xs text-gray-400 truncate">{call.summary||call.intent||'-'}</div></div><div className="text-right shrink-0"><div className="text-xs text-gray-400">{new Date(call.startedAt).toLocaleString('de-DE',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}</div><span className={`text-xs px-2 py-0.5 rounded-full font-medium mt-1 inline-block ${statusColors[call.status]||statusColors.MISSED}`}>{call.status}</span></div></div>))}</div>
    </div>
  );
}
