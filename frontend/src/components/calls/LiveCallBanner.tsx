'use client';
import { useEffect, useState } from 'react';
import { PhoneCall } from 'lucide-react';
export function LiveCallBanner() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    try { const ws = new WebSocket(`${process.env.NEXT_PUBLIC_WS_URL}/ws/admin`); ws.onmessage = (e) => { const m = JSON.parse(e.data); if(m.type==='active_calls') setCount(m.calls.length); }; return () => ws.close(); } catch {}
  }, []);
  if(count===0) return null;
  return <div className="bg-red-50 border border-red-100 rounded-2xl p-4 mb-6 flex items-center gap-3"><div className="w-8 h-8 bg-red-100 rounded-xl flex items-center justify-center"><PhoneCall size={16} className="text-red-600 animate-pulse"/></div><div className="text-sm font-medium text-red-800">{count} aktiver Anruf{count>1?'e':''}</div></div>;
}
