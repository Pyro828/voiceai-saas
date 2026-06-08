'use client';
import { useState } from 'react';
import { api } from '@/lib/utils';
import toast from 'react-hot-toast';
import { Plus, Trash2 } from 'lucide-react';
const TYPES = ['FAQ','OPENING_HOURS','SERVICE','PRICING','LOCATION','RULE','INFO'];
export function KnowledgeEditor({ businessId, items: init }: { businessId:string; items:any[] }) {
  const [items, setItems] = useState(init);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ type:'FAQ', question:'', answer:'' });
  const handleAdd = async () => { try { const n = await api(`/api/businesses/${businessId}/knowledge`,{method:'POST',body:JSON.stringify(form)}); setItems([...items,n]); setAdding(false); toast.success('Gespeichert'); } catch { toast.error('Fehler'); } };
  const handleDelete = async (id:string) => { await api(`/api/businesses/${businessId}/knowledge/${id}`,{method:'DELETE'}); setItems(items.filter((i:any)=>i.id!==id)); };
  return (
    <div>
      <div className="flex justify-between items-center mb-4"><h2 className="text-sm font-medium text-gray-700">Wissensdatenbank ({items.length})</h2><button onClick={()=>setAdding(true)} className="flex items-center gap-1 text-sm text-blue-600"><Plus size={14}/>Hinzufügen</button></div>
      {adding && <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4 mb-4 space-y-2">
        <select value={form.type} onChange={e=>setForm({...form,type:e.target.value})} className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm bg-white">{TYPES.map(t=><option key={t}>{t}</option>)}</select>
        {form.type==='FAQ' && <input placeholder="Frage" value={form.question} onChange={e=>setForm({...form,question:e.target.value})} className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"/>}
        <textarea placeholder="Antwort" value={form.answer} onChange={e=>setForm({...form,answer:e.target.value})} className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm resize-none" rows={3}/>
        <div className="flex gap-2"><button onClick={handleAdd} className="px-4 py-2 bg-gray-900 text-white rounded-xl text-sm">Speichern</button><button onClick={()=>setAdding(false)} className="px-4 py-2 text-gray-500 text-sm">Abbrechen</button></div>
      </div>}
      <div className="space-y-2">{items.map((item:any)=>(<div key={item.id} className="flex items-start gap-3 bg-white border border-gray-100 rounded-xl p-3"><span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-lg shrink-0">{item.type}</span><div className="flex-1 min-w-0">{item.question&&<div className="text-xs font-medium text-gray-700">{item.question}</div>}<div className="text-sm text-gray-600 truncate">{item.answer}</div></div><button onClick={()=>handleDelete(item.id)} className="text-gray-300 hover:text-red-400 shrink-0"><Trash2 size={14}/></button></div>))}</div>
    </div>
  );
}
