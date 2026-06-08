'use client';
// frontend/src/app/admin/page.tsx
// Main Admin Dashboard

import { useEffect, useState } from 'react';
import useSWR from 'swr';
import { Phone, Calendar, TrendingUp, Shield, Plus, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { fetcher, formatNumber } from '@/lib/utils';
import { BusinessCard } from '@/components/dashboard/BusinessCard';
import { MetricCard } from '@/components/dashboard/MetricCard';
import { LiveCallBanner } from '@/components/calls/LiveCallBanner';

export default function AdminDashboard() {
  const { data: businesses, isLoading } = useSWR('/api/businesses', fetcher);
  const { data: analytics } = useSWR('/api/analytics/overview', fetcher);

  const activeCount = businesses?.filter((b: any) => b.status === 'ACTIVE').length ?? 0;

  return (
    <main className="p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-medium text-gray-900">Übersicht</h1>
          <p className="text-sm text-gray-500 mt-0.5">{activeCount} aktive Mandanten</p>
        </div>
        <Link
          href="/admin/businesses/new"
          className="flex items-center gap-2 bg-gray-900 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-gray-800 transition-colors"
        >
          <Plus size={16} />
          Unternehmen hinzufügen
        </Link>
      </div>

      {/* Live call banner (if any call is active) */}
      <LiveCallBanner />

      {/* Global metrics */}
      <div className="grid grid-cols-4 gap-4 mb-8">
        <MetricCard
          label="Anrufe heute (gesamt)"
          value={formatNumber(analytics?.totalCallsToday ?? 0)}
          icon={<Phone size={18} />}
          change={analytics?.callsChangePercent}
          color="blue"
        />
        <MetricCard
          label="Termine heute"
          value={formatNumber(analytics?.appointmentsToday ?? 0)}
          icon={<Calendar size={18} />}
          color="green"
        />
        <MetricCard
          label="Monatsumsatz"
          value={`€${formatNumber(analytics?.mrr ?? 0)}`}
          icon={<TrendingUp size={18} />}
          color="purple"
        />
        <MetricCard
          label="Spam blockiert"
          value={formatNumber(analytics?.spamToday ?? 0)}
          icon={<Shield size={18} />}
          color="orange"
        />
      </div>

      {/* Businesses grid */}
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-medium text-gray-900">Alle Mandanten</h2>
        <Link href="/admin/businesses" className="text-sm text-blue-600 hover:text-blue-700 flex items-center gap-1">
          Alle anzeigen <ArrowRight size={14} />
        </Link>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-3 gap-4">
          {[1,2,3].map(i => <div key={i} className="h-36 bg-gray-100 rounded-2xl animate-pulse" />)}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-4">
          {businesses?.slice(0, 9).map((biz: any) => (
            <BusinessCard key={biz.id} business={biz} />
          ))}
        </div>
      )}
    </main>
  );
}
