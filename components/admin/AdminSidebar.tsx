'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  LayoutDashboard,
  Users,
  KeyRound,
  Bot,
  Layers,
  FolderTree,
  TicketCheck,
  Bell,
  Settings,
  MessageSquare,
} from 'lucide-react';
import { Logo } from '@/components/common/Logo';
import { cn } from '@/utils/cn';

interface NavItem {
  labelKey: string;
  href: string;
  icon: React.FC<{ className?: string }>;
  badge?: number;
}

interface AdminSidebarProps {
  locale: string;
  unreadCount?: number;
  onNavigate?: () => void;
}

export function AdminSidebar({
  locale,
  unreadCount = 0,
  onNavigate,
}: AdminSidebarProps) {
  const t = useTranslations('admin');
  const pathname = usePathname();

  const items: NavItem[] = useMemo(
    () => [
      { labelKey: 'nav.dashboard', href: `/${locale}/admin`, icon: LayoutDashboard },
      { labelKey: 'nav.users', href: `/${locale}/admin/users`, icon: Users },
      { labelKey: 'nav.apiKeys', href: `/${locale}/admin/api-keys`, icon: KeyRound },
      { labelKey: 'nav.models', href: `/${locale}/admin/models`, icon: Bot },
      { labelKey: 'nav.personas', href: `/${locale}/admin/personas`, icon: Layers },
      { labelKey: 'nav.categories', href: `/${locale}/admin/categories`, icon: FolderTree },
      { labelKey: 'nav.inviteCodes', href: `/${locale}/admin/invite-codes`, icon: TicketCheck },
      {
        labelKey: 'nav.notifications',
        href: `/${locale}/admin/notifications`,
        icon: Bell,
        badge: unreadCount,
      },
      { labelKey: 'nav.settings', href: `/${locale}/admin/settings`, icon: Settings },
    ],
    [locale, unreadCount, t],
  );

  const isActive = (href: string) => {
    if (href === `/${locale}/admin`) return pathname === href;
    return pathname?.startsWith(href) ?? false;
  };

  return (
    <nav className="flex h-full w-[220px] flex-col border-e border-emerald-900/40 bg-[#0D4026]">
      {/* Logo */}
      <div className="flex h-14 items-center px-4 border-b border-emerald-900/40">
        <Logo size="sm" variant="full" />
      </div>

      {/* Items */}
      <div className="flex-1 overflow-y-auto py-2 px-2 space-y-0.5">
        {items.map((item) => {
          const active = isActive(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                'group flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors',
                active
                  ? 'bg-emerald-500/15 text-emerald-300 border-s-2 border-emerald-400'
                  : 'text-emerald-200/60 hover:bg-emerald-500/10 hover:text-emerald-200 border-s-2 border-transparent',
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="flex-1 truncate">{t(item.labelKey)}</span>
              {item.badge !== undefined && item.badge > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white">
                  {item.badge > 99 ? '99+' : item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </div>

      {/* Back to chat */}
      <div className="border-t border-emerald-900/40 p-2">
        <Link
          href={`/${locale}/chat`}
          className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-emerald-200/50 hover:bg-emerald-500/10 hover:text-emerald-200 transition-colors"
        >
          <MessageSquare className="h-4 w-4" />
          <span>{t('nav.backToChat')}</span>
        </Link>
      </div>
    </nav>
  );
}