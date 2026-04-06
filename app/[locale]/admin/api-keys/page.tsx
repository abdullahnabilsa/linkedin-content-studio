'use client';

import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { KeyRound } from 'lucide-react';
import { ApiKeysTable } from '@/components/admin/ApiKeysTable';

export default function AdminApiKeysPage() {
  const params = useParams();
  const locale = (params?.locale as string) ?? 'ar';
  const t = useTranslations('admin');

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 border border-emerald-500/20">
          <KeyRound className="h-5 w-5 text-emerald-400" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-[var(--text-primary)]">{t('apiKeys.title')}</h1>
          <p className="text-xs text-[var(--text-muted)]">{t('apiKeys.subtitle')}</p>
        </div>
      </div>
      <ApiKeysTable locale={locale} />
    </div>
  );
}