'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import {
  Plus,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { EmptyState } from '@/components/common/EmptyState';
import { cn } from '@/utils/cn';
import { AI_PLATFORMS } from '@/utils/constants';

interface ApiKeyRow {
  id: string;
  platform: string;
  label: string;
  is_active: boolean;
  last_used_at: string | null;
  created_at: string;
  model_count: number;
}

interface ApiKeysTableProps {
  locale: string;
}

export function ApiKeysTable({ locale }: ApiKeysTableProps) {
  const t = useTranslations('admin');

  const [keys, setKeys] = useState<ApiKeyRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  /* ── Add / Edit dialog ────────────────────────── */
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingKey, setEditingKey] = useState<ApiKeyRow | null>(null);
  const [formPlatform, setFormPlatform] = useState('');
  const [formApiKey, setFormApiKey] = useState('');
  const [formLabel, setFormLabel] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [saving, setSaving] = useState(false);

  /* ── Delete confirm ───────────────────────────── */
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingKey, setDeletingKey] = useState<ApiKeyRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  /* ── Fetch ─────────────────────────────────────── */
  const fetchKeys = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/admin/api-keys');
      const json = await res.json();
      if (json.success) setKeys(json.data ?? []);
    } catch { /* silently fail */ }
    finally { setIsLoading(false); }
  }, []);

  useEffect(() => { fetchKeys(); }, [fetchKeys]);

  /* ── Open dialog ───────────────────────────────── */
  const openAdd = () => {
    setEditingKey(null);
    setFormPlatform('');
    setFormApiKey('');
    setFormLabel('');
    setShowKey(false);
    setDialogOpen(true);
  };

  const openEdit = (k: ApiKeyRow) => {
    setEditingKey(k);
    setFormPlatform(k.platform);
    setFormApiKey('');
    setFormLabel(k.label);
    setShowKey(false);
    setDialogOpen(true);
  };

  /* ── Save (create / update) ────────────────────── */
  const handleSave = async () => {
    setSaving(true);
    try {
      if (editingKey) {
        const body: Record<string, unknown> = { id: editingKey.id, label: formLabel };
        if (formApiKey.trim()) body.key = formApiKey.trim();
        await fetch('/api/admin/api-keys', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
      } else {
        await fetch('/api/admin/api-keys', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ platform: formPlatform, key: formApiKey.trim(), label: formLabel.trim() }),
        });
      }
      setDialogOpen(false);
      fetchKeys();
    } finally { setSaving(false); }
  };

  /* ── Toggle active ─────────────────────────────── */
  const toggleActive = async (k: ApiKeyRow) => {
    await fetch('/api/admin/api-keys', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: k.id, is_active: !k.is_active }),
    });
    fetchKeys();
  };

  /* ── Delete ────────────────────────────────────── */
  const handleDelete = async () => {
    if (!deletingKey) return;
    setDeleting(true);
    try {
      await fetch('/api/admin/api-keys', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: deletingKey.id }),
      });
      setDeleteOpen(false);
      setDeletingKey(null);
      fetchKeys();
    } finally { setDeleting(false); }
  };

  const platformLabel = (p: string) => AI_PLATFORMS.find((ap) => ap.id === p)?.name ?? p;

  if (isLoading) return <LoadingSpinner size="lg" />;

  return (
    <div className="space-y-4">
      {/* Add button */}
      <div className="flex justify-end">
        <Button onClick={openAdd} className="bg-emerald-600 text-white hover:bg-emerald-700 gap-2 text-sm">
          <Plus className="h-4 w-4" /> {t('apiKeys.add')}
        </Button>
      </div>

      {keys.length === 0 ? (
        <EmptyState
          icon={<Plus className="h-10 w-10" />}
          title={t('apiKeys.empty')}
          description={t('apiKeys.emptyDesc')}
          action={{ label: t('apiKeys.add'), onClick: openAdd }}
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
          <table className="w-full min-w-[700px] text-sm">
            <thead>
              <tr className="bg-[#0D4026] text-emerald-100">
                <th className="px-4 py-3 text-start font-medium">{t('apiKeys.col.platform')}</th>
                <th className="px-4 py-3 text-start font-medium">{t('apiKeys.col.label')}</th>
                <th className="px-4 py-3 text-center font-medium">{t('apiKeys.col.status')}</th>
                <th className="px-4 py-3 text-center font-medium">{t('apiKeys.col.models')}</th>
                <th className="px-4 py-3 text-start font-medium">{t('apiKeys.col.created')}</th>
                <th className="px-4 py-3 text-center font-medium">{t('apiKeys.col.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {keys.map((k, idx) => (
                <tr
                  key={k.id}
                  className={cn(
                    'border-t border-[var(--border-subtle)] transition-colors hover:bg-emerald-500/[0.03]',
                    idx % 2 === 0 ? 'bg-[var(--bg-primary)]' : 'bg-[var(--bg-elevated)]/30',
                  )}
                >
                  <td className="px-4 py-3 font-medium text-[var(--text-primary)]">{platformLabel(k.platform)}</td>
                  <td className="px-4 py-3 text-[var(--text-secondary)]">{k.label}</td>
                  <td className="px-4 py-3 text-center">
                    <button onClick={() => toggleActive(k)} className="inline-flex items-center">
                      {k.is_active ? (
                        <Badge className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[10px] gap-1">
                          <ToggleRight className="h-3 w-3" /> {t('apiKeys.active')}
                        </Badge>
                      ) : (
                        <Badge className="bg-gray-500/20 text-gray-400 border border-gray-500/30 text-[10px] gap-1">
                          <ToggleLeft className="h-3 w-3" /> {t('apiKeys.inactive')}
                        </Badge>
                      )}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-center text-xs text-[var(--text-muted)]">{k.model_count}</td>
                  <td className="px-4 py-3 text-xs text-[var(--text-muted)]">{new Date(k.created_at).toLocaleDateString(locale)}</td>
                  <td className="px-4 py-3 text-center">
                    <div className="flex items-center justify-center gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-[var(--text-muted)]" onClick={() => openEdit(k)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-red-400" onClick={() => { setDeletingKey(k); setDeleteOpen(true); }}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add / Edit dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="bg-[var(--bg-elevated)] border-[var(--border-default)] sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[var(--text-primary)]">
              {editingKey ? t('apiKeys.edit') : t('apiKeys.addTitle')}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {/* Platform (only on add) */}
            {!editingKey && (
              <div className="space-y-2">
                <Label className="text-xs text-[var(--text-secondary)]">{t('apiKeys.form.platform')}</Label>
                <Select value={formPlatform} onValueChange={setFormPlatform}>
                  <SelectTrigger className="bg-[var(--bg-primary)] border-[var(--border-default)] text-[var(--text-primary)]">
                    <SelectValue placeholder={t('apiKeys.form.platformPlaceholder')} />
                  </SelectTrigger>
                  <SelectContent className="bg-[var(--bg-elevated)] border-[var(--border-default)]">
                    {AI_PLATFORMS.map((p) => (
                      <SelectItem key={p.id} value={p.id} className="text-[var(--text-primary)] text-sm">
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {/* Label */}
            <div className="space-y-2">
              <Label className="text-xs text-[var(--text-secondary)]">{t('apiKeys.form.label')}</Label>
              <Input
                value={formLabel}
                onChange={(e) => setFormLabel(e.target.value)}
                placeholder={t('apiKeys.form.labelPlaceholder')}
                className="bg-[var(--bg-primary)] border-[var(--border-default)] text-[var(--text-primary)] text-sm"
              />
            </div>
            {/* API Key */}
            <div className="space-y-2">
              <Label className="text-xs text-[var(--text-secondary)]">
                {t('apiKeys.form.key')} {editingKey && <span className="text-[var(--text-muted)]">({t('apiKeys.form.keyOptional')})</span>}
              </Label>
              <div className="relative">
                <Input
                  type={showKey ? 'text' : 'password'}
                  value={formApiKey}
                  onChange={(e) => setFormApiKey(e.target.value)}
                  placeholder={editingKey ? t('apiKeys.form.keyReplacePlaceholder') : 'sk-...'}
                  className="pe-10 bg-[var(--bg-primary)] border-[var(--border-default)] text-[var(--text-primary)] text-sm font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowKey(!showKey)}
                  className="absolute end-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setDialogOpen(false)} className="text-[var(--text-muted)]">{t('common.cancel')}</Button>
            <Button
              onClick={handleSave}
              disabled={saving || (!editingKey && (!formPlatform || !formApiKey.trim() || !formLabel.trim())) || (!!editingKey && !formLabel.trim())}
              className="bg-emerald-600 text-white hover:bg-emerald-700 gap-2"
            >
              {saving && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />}
              {editingKey ? t('common.save') : t('apiKeys.add')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <ConfirmDialog
        open={deleteOpen}
        onClose={() => { setDeleteOpen(false); setDeletingKey(null); }}
        onConfirm={handleDelete}
        title={t('apiKeys.deleteTitle')}
        description={t('apiKeys.deleteDesc', { label: deletingKey?.label ?? '' })}
        variant="danger"
        isLoading={deleting}
      />
    </div>
  );
}