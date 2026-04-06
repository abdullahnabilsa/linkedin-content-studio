'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useTranslations } from 'next-intl';
import {
  Search,
  MoreHorizontal,
  ChevronLeft,
  ChevronRight,
  Crown,
  ShieldCheck,
  ShieldOff,
  Ban,
  CheckCircle2,
  Trash2,
  ArrowUpDown,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { EmptyState } from '@/components/common/EmptyState';
import { useAuthStore } from '@/stores/authStore';
import { cn } from '@/utils/cn';

interface UserRow {
  id: string;
  email: string;
  display_name: string | null;
  role: string;
  is_super_admin: boolean;
  is_banned: boolean;
  created_at: string;
  updated_at: string;
  conversation_count: number;
  message_count: number;
}

interface UsersTableProps {
  locale: string;
}

type RoleFilter = 'all' | 'admin' | 'premium' | 'free';
type StatusFilter = 'all' | 'active' | 'banned';

export function UsersTable({ locale }: UsersTableProps) {
  const t = useTranslations('admin');
  const { profile: myProfile } = useAuthStore();
  const isSuperAdmin = myProfile?.is_super_admin === true;

  const [users, setUsers] = useState<UserRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortBy, setSortBy] = useState<string>('created_at');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const LIMIT = 20;
  const debounceRef = useRef<NodeJS.Timeout>();

  /* ── Upgrade dialog state ──────────────────────── */
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradeUser, setUpgradeUser] = useState<UserRow | null>(null);
  const [durationType, setDurationType] = useState<'fixed' | 'relative'>('relative');
  const [relativeDays, setRelativeDays] = useState(30);
  const [fixedStart, setFixedStart] = useState(new Date().toISOString().split('T')[0]);
  const [fixedEnd, setFixedEnd] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  /* ── Confirm dialogs state ─────────────────────── */
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    description: string;
    variant: 'danger' | 'warning' | 'default';
    requireText?: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  /* ── Fetch users ───────────────────────────────── */
  const fetchUsers = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: LIMIT.toString(),
        role: roleFilter,
        status: statusFilter,
        sortBy,
        sortDir,
      });
      if (search.trim()) params.set('search', search.trim());

      const res = await fetch(`/api/admin/users?${params}`);
      const json = await res.json();
      if (json.success) {
        setUsers(json.data.users ?? []);
        setTotal(json.data.total ?? 0);
      }
    } catch {
      /* silently fail */
    } finally {
      setIsLoading(false);
    }
  }, [page, roleFilter, statusFilter, sortBy, sortDir, search]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  /* Debounced search */
  const handleSearchChange = (val: string) => {
    setSearch(val);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setPage(1);
    }, 300);
  };

  /* ── Actions ───────────────────────────────────── */
  const patchUser = async (id: string, data: Record<string, unknown>) => {
    setActionLoading(true);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...data }),
      });
      const json = await res.json();
      if (json.success) fetchUsers();
    } finally {
      setActionLoading(false);
    }
  };

  const deleteUser = async (id: string) => {
    setActionLoading(true);
    try {
      await fetch('/api/admin/users', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      fetchUsers();
    } finally {
      setActionLoading(false);
    }
  };

  const handleUpgradeSubmit = async () => {
    if (!upgradeUser) return;
    let expiresAt: string;
    if (durationType === 'relative') {
      const d = new Date();
      d.setDate(d.getDate() + relativeDays);
      expiresAt = d.toISOString();
    } else {
      expiresAt = new Date(fixedEnd + 'T23:59:59Z').toISOString();
    }
    await patchUser(upgradeUser.id, { role: 'premium', premium_expires_at: expiresAt });
    setUpgradeOpen(false);
    setUpgradeUser(null);
  };

  const openConfirm = (cfg: NonNullable<typeof confirmAction>) => {
    setConfirmAction(cfg);
    setConfirmOpen(true);
  };

  /* ── Helpers ───────────────────────────────────── */
  const roleBadge = (role: string, isSA: boolean) => {
    if (isSA) return <Badge className="bg-purple-500/20 text-purple-400 border border-purple-500/30 text-[10px]">Super Admin</Badge>;
    switch (role) {
      case 'admin': return <Badge className="bg-purple-500/20 text-purple-400 border border-purple-500/30 text-[10px]">Admin</Badge>;
      case 'premium': return <Badge className="bg-amber-500/20 text-amber-400 border border-amber-500/30 text-[10px]">Premium</Badge>;
      default: return <Badge className="bg-gray-500/20 text-gray-400 border border-gray-500/30 text-[10px]">Free</Badge>;
    }
  };

  const totalPages = Math.ceil(total / LIMIT);

  const toggleSort = (col: string) => {
    if (sortBy === col) setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    else { setSortBy(col); setSortDir('desc'); }
  };

  const ROLE_TABS: RoleFilter[] = ['all', 'admin', 'premium', 'free'];

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full max-w-xs">
          <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <Input
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder={t('users.searchPlaceholder')}
            className="ps-9 bg-[var(--bg-primary)] border-[var(--border-default)] text-[var(--text-primary)] text-sm"
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {ROLE_TABS.map((r) => (
            <button
              key={r}
              onClick={() => { setRoleFilter(r); setPage(1); }}
              className={cn(
                'rounded-full px-3 py-1 text-xs font-medium transition-colors border',
                roleFilter === r
                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                  : 'bg-transparent text-[var(--text-muted)] border-[var(--border-subtle)] hover:border-emerald-500/20',
              )}
            >
              {t(`users.role.${r}`)}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
        <table className="w-full min-w-[800px] text-sm">
          <thead>
            <tr className="bg-[#0D4026] text-emerald-100">
              <th className="px-4 py-3 text-start font-medium">{t('users.col.user')}</th>
              <th className="px-4 py-3 text-start font-medium">{t('users.col.role')}</th>
              <th className="px-4 py-3 text-start font-medium cursor-pointer select-none" onClick={() => toggleSort('created_at')}>
                <span className="inline-flex items-center gap-1">{t('users.col.joined')} <ArrowUpDown className="h-3 w-3" /></span>
              </th>
              <th className="px-4 py-3 text-start font-medium">{t('users.col.status')}</th>
              <th className="px-4 py-3 text-center font-medium cursor-pointer select-none" onClick={() => toggleSort('conversation_count')}>
                <span className="inline-flex items-center gap-1">{t('users.col.conversations')} <ArrowUpDown className="h-3 w-3" /></span>
              </th>
              <th className="px-4 py-3 text-center font-medium">{t('users.col.messages')}</th>
              <th className="px-4 py-3 text-center font-medium">{t('users.col.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={7} className="py-12 text-center"><LoadingSpinner size="md" /></td></tr>
            ) : users.length === 0 ? (
              <tr><td colSpan={7} className="py-12"><EmptyState icon={<Search className="h-10 w-10" />} title={t('users.empty')} /></td></tr>
            ) : (
              users.map((u, idx) => (
                <tr
                  key={u.id}
                  className={cn(
                    'border-t border-[var(--border-subtle)] transition-colors hover:bg-emerald-500/[0.03]',
                    idx % 2 === 0 ? 'bg-[var(--bg-primary)]' : 'bg-[var(--bg-elevated)]/30',
                    u.is_super_admin && 'bg-purple-500/[0.03]',
                  )}
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/10 border border-emerald-500/20 text-xs font-semibold text-emerald-400 shrink-0">
                        {(u.display_name || u.email).charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        {u.display_name && <p className="truncate text-xs font-medium text-[var(--text-primary)]">{u.display_name}</p>}
                        <p className="truncate text-[10px] text-[var(--text-muted)]">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">{roleBadge(u.role, u.is_super_admin)}</td>
                  <td className="px-4 py-3 text-xs text-[var(--text-secondary)]">{new Date(u.created_at).toLocaleDateString(locale)}</td>
                  <td className="px-4 py-3">
                    {u.is_banned ? (
                      <Badge className="bg-red-500/20 text-red-400 border border-red-500/30 text-[10px]">{t('users.banned')}</Badge>
                    ) : (
                      <Badge className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[10px]">{t('users.active')}</Badge>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center text-xs text-[var(--text-secondary)]">{u.conversation_count}</td>
                  <td className="px-4 py-3 text-center text-xs text-[var(--text-secondary)]">{u.message_count}</td>
                  <td className="px-4 py-3 text-center">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-[var(--text-muted)]">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="bg-[var(--bg-elevated)] border-[var(--border-default)] min-w-[180px]">
                        {/* Upgrade to Premium */}
                        {u.role !== 'premium' && u.role !== 'admin' && !u.is_super_admin && (
                          <DropdownMenuItem
                            onClick={() => { setUpgradeUser(u); setUpgradeOpen(true); }}
                            className="text-xs gap-2 text-amber-400 focus:text-amber-400"
                          >
                            <Crown className="h-3.5 w-3.5" /> {t('users.action.upgradePremium')}
                          </DropdownMenuItem>
                        )}
                        {/* Downgrade to Free */}
                        {u.role === 'premium' && !u.is_super_admin && (
                          <DropdownMenuItem
                            onClick={() => openConfirm({
                              title: t('users.action.downgradeTitle'),
                              description: t('users.action.downgradeDesc', { email: u.email }),
                              variant: 'warning',
                              onConfirm: () => patchUser(u.id, { role: 'free', premium_expires_at: null }),
                            })}
                            className="text-xs gap-2 text-[var(--text-secondary)]"
                          >
                            <ShieldOff className="h-3.5 w-3.5" /> {t('users.action.downgradeFree')}
                          </DropdownMenuItem>
                        )}
                        {/* Upgrade to Admin (super admin only) */}
                        {isSuperAdmin && u.role !== 'admin' && !u.is_super_admin && (
                          <DropdownMenuItem
                            onClick={() => openConfirm({
                              title: t('users.action.makeAdminTitle'),
                              description: t('users.action.makeAdminDesc', { email: u.email }),
                              variant: 'warning',
                              onConfirm: () => patchUser(u.id, { role: 'admin' }),
                            })}
                            className="text-xs gap-2 text-purple-400 focus:text-purple-400"
                          >
                            <ShieldCheck className="h-3.5 w-3.5" /> {t('users.action.makeAdmin')}
                          </DropdownMenuItem>
                        )}
                        {/* Downgrade from Admin (super admin only) */}
                        {isSuperAdmin && u.role === 'admin' && !u.is_super_admin && (
                          <DropdownMenuItem
                            onClick={() => openConfirm({
                              title: t('users.action.removeAdminTitle'),
                              description: t('users.action.removeAdminDesc', { email: u.email }),
                              variant: 'warning',
                              onConfirm: () => patchUser(u.id, { role: 'free' }),
                            })}
                            className="text-xs gap-2 text-[var(--text-secondary)]"
                          >
                            <ShieldOff className="h-3.5 w-3.5" /> {t('users.action.removeAdmin')}
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator className="bg-[var(--border-subtle)]" />
                        {/* Ban / Unban */}
                        {!u.is_super_admin && (
                          u.is_banned ? (
                            <DropdownMenuItem
                              onClick={() => openConfirm({
                                title: t('users.action.unbanTitle'),
                                description: t('users.action.unbanDesc', { email: u.email }),
                                variant: 'default',
                                onConfirm: () => patchUser(u.id, { is_banned: false }),
                              })}
                              className="text-xs gap-2 text-emerald-400 focus:text-emerald-400"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> {t('users.action.unban')}
                            </DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem
                              onClick={() => openConfirm({
                                title: t('users.action.banTitle'),
                                description: t('users.action.banDesc', { email: u.email }),
                                variant: 'danger',
                                onConfirm: () => patchUser(u.id, { is_banned: true }),
                              })}
                              className="text-xs gap-2 text-red-400 focus:text-red-400"
                            >
                              <Ban className="h-3.5 w-3.5" /> {t('users.action.ban')}
                            </DropdownMenuItem>
                          )
                        )}
                        {/* Delete */}
                        {!u.is_super_admin && (
                          <>
                            <DropdownMenuSeparator className="bg-[var(--border-subtle)]" />
                            <DropdownMenuItem
                              onClick={() => openConfirm({
                                title: t('users.action.deleteTitle'),
                                description: t('users.action.deleteDesc', { email: u.email }),
                                variant: 'danger',
                                requireText: 'delete',
                                onConfirm: () => deleteUser(u.id),
                              })}
                              className="text-xs gap-2 text-red-400 focus:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" /> {t('users.action.delete')}
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <p className="text-xs text-[var(--text-muted)]">
            {t('users.showing', { from: (page - 1) * LIMIT + 1, to: Math.min(page * LIMIT, total), total })}
          </p>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" className="h-8 w-8" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="px-2 text-xs text-[var(--text-secondary)]">{page} / {totalPages}</span>
            <Button variant="ghost" size="icon" className="h-8 w-8" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Upgrade to Premium dialog */}
      <Dialog open={upgradeOpen} onOpenChange={setUpgradeOpen}>
        <DialogContent className="bg-[var(--bg-elevated)] border-[var(--border-default)] sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[var(--text-primary)]">{t('users.upgrade.title')}</DialogTitle>
          </DialogHeader>
          {upgradeUser && (
            <div className="space-y-4">
              <p className="text-xs text-[var(--text-secondary)]">
                {t('users.upgrade.forUser', { email: upgradeUser.email })}
              </p>

              {/* Duration type toggle */}
              <div className="flex gap-2">
                <button
                  onClick={() => setDurationType('relative')}
                  className={cn(
                    'flex-1 rounded-lg border px-3 py-2 text-xs font-medium transition-colors',
                    durationType === 'relative'
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                      : 'border-[var(--border-subtle)] text-[var(--text-muted)]',
                  )}
                >
                  {t('users.upgrade.relative')}
                </button>
                <button
                  onClick={() => setDurationType('fixed')}
                  className={cn(
                    'flex-1 rounded-lg border px-3 py-2 text-xs font-medium transition-colors',
                    durationType === 'fixed'
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                      : 'border-[var(--border-subtle)] text-[var(--text-muted)]',
                  )}
                >
                  {t('users.upgrade.fixed')}
                </button>
              </div>

              {durationType === 'relative' ? (
                <div className="space-y-2">
                  <Label className="text-xs text-[var(--text-secondary)]">{t('users.upgrade.days')}</Label>
                  <Input
                    type="number"
                    min={1}
                    max={3650}
                    value={relativeDays}
                    onChange={(e) => setRelativeDays(parseInt(e.target.value) || 30)}
                    className="bg-[var(--bg-primary)] border-[var(--border-default)] text-[var(--text-primary)] text-sm"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label className="text-xs text-[var(--text-secondary)]">{t('users.upgrade.start')}</Label>
                    <Input
                      type="date"
                      value={fixedStart}
                      onChange={(e) => setFixedStart(e.target.value)}
                      className="bg-[var(--bg-primary)] border-[var(--border-default)] text-[var(--text-primary)] text-sm"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs text-[var(--text-secondary)]">{t('users.upgrade.end')}</Label>
                    <Input
                      type="date"
                      value={fixedEnd}
                      onChange={(e) => setFixedEnd(e.target.value)}
                      min={fixedStart}
                      className="bg-[var(--bg-primary)] border-[var(--border-default)] text-[var(--text-primary)] text-sm"
                    />
                  </div>
                </div>
              )}
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setUpgradeOpen(false)} className="text-[var(--text-muted)]">
              {t('common.cancel')}
            </Button>
            <Button
              onClick={handleUpgradeSubmit}
              disabled={actionLoading || (durationType === 'fixed' && !fixedEnd)}
              className="bg-amber-600 text-white hover:bg-amber-700 gap-2"
            >
              {actionLoading && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />}
              <Crown className="h-4 w-4" />
              {t('users.upgrade.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Generic confirm dialog */}
      {confirmAction && (
        <ConfirmDialog
          open={confirmOpen}
          onClose={() => { setConfirmOpen(false); setConfirmAction(null); }}
          onConfirm={async () => {
            await confirmAction.onConfirm();
            setConfirmOpen(false);
            setConfirmAction(null);
          }}
          title={confirmAction.title}
          description={confirmAction.description}
          variant={confirmAction.variant}
          requireConfirmText={confirmAction.requireText}
          isLoading={actionLoading}
        />
      )}
    </div>
  );
}