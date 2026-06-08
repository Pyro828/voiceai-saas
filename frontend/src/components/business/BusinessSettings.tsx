'use client';
import { useForm } from 'react-hook-form';
import { api } from '@/lib/utils';
import toast from 'react-hot-toast';
export function BusinessSettings({ business, onSave }: { business:any; onSave:()=>void }) {
  const { register, handleSubmit } = useForm({ defaultValues: business });
  const onSubmit = async (data:any) => { try { await api(`/api/businesses/${business.id}`,{method:'PATCH',body:JSON.stringify(data)}); toast.success('Gespeichert'); onSave(); } catch { toast.error('Fehler'); } };
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 max-w-xl">
      <h2 className="text-sm font-medium text-gray-700 mb-4">Einstellungen</h2>
      {[{l:'Name',n:'name'},{l:'E-Mail',n:'email'},{l:'Twilio Nummer',n:'twilioNumber'},{l:'Weiterleitungs-Nr.',n:'transferPhone'},{l:'Begrüssung',n:'callGreeting'}].map(f=>(<div key={f.n}><label className="block text-xs text-gray-500 mb-1">{f.l}</label><input {...register(f.n)} className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-blue-400"/></div>))}
      <div><label className="block text-xs text-gray-500 mb-1">Sprache</label><select {...register('language')} className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-white"><option value="de">Deutsch</option><option value="en">English</option><option value="fr">Francais</option></select></div>
      <div><label className="block text-xs text-gray-500 mb-1">KI-Persoenlichkeit</label><textarea {...register('aiPersonality')} rows={4} className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm resize-none focus:outline-none focus:border-blue-400"/></div>
      <button type="submit" className="px-5 py-2.5 bg-gray-900 text-white rounded-xl text-sm font-medium hover:bg-gray-800">Speichern</button>
    </form>
  );
}
