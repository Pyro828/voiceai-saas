'use client';
import useSWR from 'swr';
import { fetcher } from '@/lib/utils';
export function AppointmentList({ businessId }: { businessId:string }) {
  const { data } = useSWR(`/api/appointments?businessId=${businessId}`, fetcher);
  return (
    <div><h2 className="text-sm font-medium text-gray-700 mb-4">Termine</h2>
    <div className="space-y-2">{data?.map((a:any)=>(<div key={a.id} className="bg-white border border-gray-100 rounded-xl p-3 flex items-center gap-4"><div className="w-12 h-12 bg-blue-50 rounded-xl flex flex-col items-center justify-center shrink-0"><span className="text-xs text-blue-700 font-medium">{new Date(a.datetime).toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit'})}</span><span className="text-xs text-blue-500">{new Date(a.datetime).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'})}</span></div><div className="flex-1 min-w-0"><div className="text-sm font-medium text-gray-900">{a.callerName||a.callerPhone}</div><div className="text-xs text-gray-400">{a.service||'Termin'}</div></div><span className={`text-xs px-2 py-0.5 rounded-full font-medium ${a.status==='CONFIRMED'?'bg-green-100 text-green-700':'bg-gray-100 text-gray-600'}`}>{a.status}</span></div>))}</div>
    </div>
  );
}
