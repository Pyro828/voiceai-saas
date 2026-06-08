export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <aside className="w-56 bg-white border-r border-gray-100 flex flex-col py-6 px-3 shrink-0 fixed h-full">
        <div className="px-3 mb-8">
          <div className="text-sm font-semibold text-gray-900">VoiceAI</div>
          <div className="text-xs text-gray-400">Admin Panel</div>
        </div>
        <nav className="space-y-0.5">
          <a href="/admin" className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm text-gray-600 hover:bg-gray-50">Dashboard</a>
          <a href="/admin/businesses" className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm text-gray-600 hover:bg-gray-50">Mandanten</a>
          <a href="/admin/calls" className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm text-gray-600 hover:bg-gray-50">Anrufe</a>
          <a href="/admin/appointments" className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm text-gray-600 hover:bg-gray-50">Termine</a>
          <a href="/admin/analytics" className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm text-gray-600 hover:bg-gray-50">Analytics</a>
        </nav>
      </aside>
      <main className="ml-56 flex-1 min-h-screen">{children}</main>
    </div>
  );
}