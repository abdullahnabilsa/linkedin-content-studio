'use client';

import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';

interface AdminLayoutPageProps {
  children: React.ReactNode;
}

export default function AdminRootLayout({ children }: AdminLayoutPageProps) {
  const params = useParams();
  const locale = (params?.locale as string) ?? 'ar';
  const router = useRouter();
  const { user, profile, isLoading } = useAuthStore();

  useEffect(() => {
    if (!isLoading && (!user || profile?.role !== 'admin')) {
      router.replace(`/${locale}/chat`);
    }
  }, [user, profile, isLoading, locale, router]);

  if (isLoading) {
    return <LoadingSpinner size="page" text="Loading admin…" />;
  }

  if (!user || profile?.role !== 'admin') {
    return null;
  }

  return <AdminLayout locale={locale}>{children}</AdminLayout>;
}