'use client';
import useSWR from 'swr';
import { useParams } from 'next/navigation';
import { fetcher } from '@/lib/utils';
import { KnowledgeEditor } from '@/components/business/KnowledgeEditor';

export default function BusinessDetailPage() {
  const { id } = useParams();
  const { data: business } = useSWR(`/api/businesses/${id}`, fetcher);

  if (!business) return <div className="p-8 text-gray-400">Laden…</div>;
  if (!business.name) return <div className="p-8 text-gray-400">Nicht gefunden</div>;

  return (
    <div className="max-w-4xl mx-auto p-8">
      <div className="flex items-center gap-4 mb-8">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-violet-600 flex items-center justify-center text-white font-semibold text-lg">
          {business.name[0]}
        </div>
        <div>
          <h1 className="text-xl font-medium text-gray-900">{business.name}</h1>
          <p className="text-sm text-gray-400">{business.twilioNumber || 'Keine Nummer'}</p>
        </div>
      </div>
      <KnowledgeEditor businessId={id as string} items={business.knowledgeItems || []} />
    </div>
  );
}