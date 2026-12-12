import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Inbox } from 'lucide-react';
import { AdminMessagesInbox } from '@/components/AdminMessagesWidget';

export const dynamic = 'force-dynamic';

export default function AdminMessagesPage() {
  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] p-4 sm:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-[var(--border-hairline)]">
          <div className="flex items-center gap-2">
            <Inbox className="w-6 h-6 text-[var(--accent)]" />
            <h1 className="font-editorial text-2xl font-bold">Mesaje primite (Contact)</h1>
          </div>
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent)]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Înapoi la Admin</span>
          </Link>
        </div>
        <AdminMessagesInbox />
      </div>
    </div>
  );
}
