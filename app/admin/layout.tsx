import { AdminMessagesWidget } from '@/components/AdminMessagesWidget';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: { absolute: 'Administrare Redacție | Dolj24' },
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <>{children}
      <AdminMessagesWidget /></>;
}
