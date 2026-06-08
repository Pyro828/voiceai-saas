'use client';
import useSWR from 'swr';
import { fetcher } from '@/lib/utils';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
export function AnalyticsPanel({ businessId }: { businessId:string }) {
  const { data } = useSWR(`/api/analytics/business/${businessId}`, fetcher);
  const chartData = data?.slice(0,14).reverse().map((d:any)=>({ date:new Date(d.date).toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit'}), Anrufe:d.callsTotal, Termine:d.appointmentsBooked }));
  return (
    <div><h2 className="text-sm font-medium text-gray-700 mb-4">Letzte 14 Tage</h2>
    <div className="bg-white border border-gray-100 rounded-2xl p-4" style={{height:240}}>
      <ResponsiveContainer width="100%" height="100%"><BarChart data={chartData} barSize={10} barGap={4}><XAxis dataKey="date" tick={{fontSize:11}} axisLine={false} tickLine={false}/><YAxis tick={{fontSize:11}} axisLine={false} tickLine={false}/><Tooltip contentStyle={{borderRadius:12,border:'none',fontSize:12}}/><Bar dataKey="Anrufe" fill="#007AFF" radius={[4,4,0,0]}/><Bar dataKey="Termine" fill="#34C759" radius={[4,4,0,0]}/></BarChart></ResponsiveContainer>
    </div></div>
  );
}
