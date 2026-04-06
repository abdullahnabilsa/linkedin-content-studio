'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  Users,
  Crown,
  Activity,
  BookOpen,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import { StatsCards } from '@/components/admin/StatsCards';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { ErrorMessage } from '@/components/common/ErrorMessage';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/utils/cn';
import { formatNumber } from '@/utils/formatters';

interface DashboardStats {
  totalUsers: number;
  premiumUsers: number;
  activeToday: number;
  totalPosts: number;
  topPersonas: { name: string; usage_count: number }[];
  recentUsers: { email: string; role: string; created_at: string }[];
  recentNotifications: { id: string; title: string; priority: string; created_at: string }[];
}

export default function AdminDashboardPage() {
  const params = useParams();
  const locale = (params?.locale as string) ?? 'ar';
  const isRTL = locale === 'ar';
  const router = useRouter();
  const t = useTranslations('admin');

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStats = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/stats');
      const json = await res.json();
      if (!json.success) throw new Error(json.message);
      setStats(json.data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load stats');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  if (isLoading) return <LoadingSpinner size="page" text={t('dashboard.loading')} />;
  if (error) return <div className="p-6"><ErrorMessage message={error} onRetry={fetchStats} /></div>;
  if (!stats) return null;

  const Chevron = isRTL ? ChevronLeft : ChevronRight;

  const roleBadgeClass = (role: string) => {
    switch (role) {
      case 'admin': return 'bg-purple-500/20 text-purple-400 border-purple-500/30';
      case 'premium': return 'bg-amber-500/20 text-amber-400 border-amber-500/30';
      default: return 'bg-gray-500/20 text-gray-400 border-gray-500/30';
    }
  };

  const priorityClass = (p: string) => {
    switch (p) {
      case 'urgent': return 'bg-red-500';
      case 'normal': return 'bg-amber-500';
      default: return 'bg-sky-500';
    }
  };

  return (
    <div className="space-y-8 p-4 sm:p-6">
      <h1 className="text-xl font-bold text-[var(--text-primary)]">{t('dashboard.title')}</h1>

      {/* Stat cards */}
      <StatsCards
        cards={[
          { label: t('dashboard.totalUsers'), value: stats.totalUsers, icon: Users, color: 'emerald' },
          { label: t('dashboard.premiumUsers'), value: stats.premiumUsers, icon: Crown, color: 'amber' },
          { label: t('dashboard.activeToday'), value: stats.activeToday, icon: Activity, color: 'sky' },
          { label: t('dashboard.totalPosts'), value: stats.totalPosts, icon: BookOpen, color: 'violet' },
        ]}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Top Personas */}
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">{t('dashboard.topPersonas')}</h2>
          </div>
          {stats.topPersonas.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-4 text-center">{t('dashboard.noPersonas')}</p>
          ) : (
            <ul className="space-y-2">
              {stats.topPersonas.map((p, i) => {
                const maxCount = stats.topPersonas[0]?.usage_count || 1;
                const pct = Math.round((p.usage_count / maxCount) * 100);
                return (
                  <li key={i} className="flex items-center gap-3">
                    <span className="w-5 text-xs text-[var(--text-muted)] text-end">{i + 1}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <span className="truncate text-xs font-medium text-[var(--text-primary)]">{p.name}</span>
                        <span className="text-[10px] text-[var(--text-muted)]">{formatNumber(p.usage_count)}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--bg-primary)] overflow-hidden">
                        <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Recent Users */}
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">{t('dashboard.recentUsers')}</h2>
            <button
              onClick={() => router.push(`/${locale}/admin/users`)}
              className="flex items-center gap-1 text-xs text-emerald-400 hover:text-emerald-300 transition-colors"
            >
              {t('dashboard.viewAll')}
              <Chevron className="h-3 w-3" />
            </button>
          </div>
          {stats.recentUsers.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-4 text-center">{t('dashboard.noUsers')}</p>
          ) : (
            <ul className="space-y-3">
              {stats.recentUsers.map((u, i) => (
                <li key={i} className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/10 border border-emerald-500/20 text-xs font-semibold text-emerald-400">
                    {u.email.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-[var(--text-primary)]">{u.email}</p>
                    <p className="text-[10px] text-[var(--text-muted)]">{new Date(u.created_at).toLocaleDateString(locale)}</p>
                  </div>
                  <Badge variant="outline" className={cn('text-[10px]', roleBadgeClass(u.role))}>
                    {u.role}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Recent Notifications */}
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">{t('dashboard.recentNotifications')}</h2>
            <button
              onClick={() => router.push(`/${locale}/admin/notifications`)}
              className="flex items-center gap-1 text-xs text-emerald-400 hover:text-emerald-300 transition-colors"
            >
              {t('dashboard.viewAll')}
              <Chevron className="h-3 w-3" />
            </button>
          </div>
          {stats.recentNotifications.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-4 text-center">{t('dashboard.noNotifications')}</p>
          ) : (
            <ul className="space-y-2">
              {stats.recentNotifications.map((n) => (
                <li key={n.id} className="flex items-center gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2">
                  <span className={cn('h-2 w-2 rounded-full shrink-0', priorityClass(n.priority))} />
                  <span className="flex-1 truncate text-xs text-[var(--text-primary)]">{n.title}</span>
                  <span className="text-[10px] text-[var(--text-muted)] shrink-0">{new Date(n.created_at).toLocaleDateString(locale)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}