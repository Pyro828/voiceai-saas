'use client';
import { api } from '@/lib/utils';
import { Calendar, Check } from 'lucide-react';
import toast from 'react-hot-toast';
export function CalendarConnections({ businessId, connections }: { businessId:string; connections:any[] }) {
  const connectGoogle = async () => { const { url } = await api(`/api/businesses/${businessId}/calendar/google/auth-url`,{method:'POST'}); window.location.href = url; };
  const isConnected = (p:string) => connections.some((c:any)=>c.provider===p);
  return (
    <div className="space-y-3">
      {[{id:'GOOGLE',label:'Google Calendar',action:connectGoogle},{id:'OUTLOOK',label:'Outlook Calendar',action:()=>toast('Coming soon')},{id:'APPLE',label:'Apple Calendar',action:()=>toast('Coming soon')}].map(cal=>(
        <div key={cal.id} className="flex items-center justify-between bg-white border border-gray-100 rounded-2xl p-4">
          <div className="flex items-center gap-3"><div className="w-9 h-9 bg-gray-50 rounded-xl flex items-center justify-center"><Calendar size={16} className="text-gray-600"/></div><div><div className="text-sm font-medium text-gray-900">{cal.label}</div><div className="text-xs text-gray-400">{isConnected(cal.id)?'Verbunden':'Nicht verbunden'}</div></div></div>
          {isConnected(cal.id)?<div className="flex items-center gap-1 text-green-600 text-xs font-medium"><Check size={14}/>Aktiv</div>:<button onClick={cal.action} className="px-3 py-1.5 bg-gray-900 text-white rounded-xl text-xs font-medium">Verbinden</button>}
        </div>
      ))}
    </div>
  );
}
