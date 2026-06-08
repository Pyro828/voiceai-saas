'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/utils';
import toast from 'react-hot-toast';
import Link from 'next/link';

export default function NewBusinessPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    name: '', email: '', twilioNumber: '', language: 'de', plan: 'PRO',
    callGreeting: '', aiPersonality: '', transferPhone: '',
  });

  const update = (key: string, value: string) => setForm(f => ({ ...f, [key]: value }));

  const handleSubmit = async () => {
    if (!form.name) { toast.error('Name ist Pflicht'); return; }
    setLoading(true);
    try {
      const biz = await api('/api/businesses', { method: 'POST', body: JSON.stringify(form) });
      toast.success(`${biz.name} angelegt!`);
      router.push(`/admin`);
    } catch { toast.error('Fehler beim Anlegen'); }
    finally { setLoading(false); }
  };

  return (
    <div className="max-w-xl mx-auto p-8">
      <div className="flex items-center gap-3 mb-8">
        <Link href="/admin" className="text-gray-400 hover:text-gray-600">←</Link>
        <h1 className="text-xl font-medium text-gray-900">Neues Unternehmen</h1>
      </div>

      <div className="space-y-4">
        <div>
          <label className="block text-xs text-gray-500 mb-1">Name *</label>
          <input value={form.name} onChange={e => update('name', e.target.value)} placeholder="z.B. Zahnarzt Schmidt" className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-gray-400"/>
        </div>
        <div>
          <label className="block text-xs text-gray-500 mb-1">E-Mail</label>
          <input value={form.email} onChange={e => update('email', e.target.value)} placeholder="info@firma.de" className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-gray-400"/>
        </div>
        <div>
          <label className="block text-xs text-gray-500 mb-1">Twilio Nummer</label>
          <input value={form.twilioNumber} onChange={e => update('twilioNumber', e.target.value)} placeholder="+49 711 123 456" className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm font-mono focus:outline-none focus:border-gray-400"/>
        </div>
        <div>
          <label className="block text-xs text-gray-500 mb-1">Begrüßung</label>
          <textarea value={form.callGreeting} onChange={e => update('callGreeting', e.target.value)} placeholder="Guten Tag, wie kann ich helfen?" className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm resize-none focus:outline-none focus:border-gray-400" rows={3}/>
        </div>
        <div>
          <label className="block text-xs text-gray-500 mb-1">Sprache</label>
          <select value={form.language} onChange={e => update('language', e.target.value)} className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-white">
            <option value="de">🇩🇪 Deutsch</option>
            <option value="en">🇬🇧 English</option>
            <option value="fr">🇫🇷 Français</option>
          </select>
        </div>
        <button onClick={handleSubmit} disabled={loading} className="w-full py-3 bg-gray-900 text-white rounded-xl text-sm font-medium hover:bg-gray-800 disabled:opacity-50">
          {loading ? 'Wird angelegt…' : '✓ Unternehmen anlegen'}
        </button>
      </div>
    </div>
  );
}