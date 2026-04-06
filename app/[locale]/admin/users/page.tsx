'use client';

import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Users } from 'lucide-react';
import { UsersTable } from '@/components/admin/UsersTable';

export default function AdminUsersPage() {
  const params = useParams();
  const locale = (params?.locale as string) ?? 'ar';
  const t = useTranslations('admin');

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 border border-emerald-500/20">
          <Users className="h-5 w-5 text-emerald-400" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-[var(--text-primary)]">{t('users.title')}</h1>
          <p className="text-xs text-[var(--text-muted)]">{t('users.subtitle')}</p>
        </div>
      </div>
      <UsersTable locale={locale} />
    </div>
  );
}