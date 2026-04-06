'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import {
  Plus,
  Pencil,
  Trash2,
  ChevronDown,
  ChevronUp,
  ToggleLeft,
  ToggleRight,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { EmptyState } from '@/components/common/EmptyState';
import { cn } from '@/utils/cn';
import { AI_PLATFORMS } from '@/utils/constants';

interface ModelRow {
  id: string;
  api_key_id: string;
  model_id: string;
  model_name: string;
  is_active: boolean;
  sort_order: number;
}

interface ApiKeyGroup {
  id: string;
  platform: string;
  label: string;
  is_active: boolean;
  models: ModelRow[];
}

interface ModelsManagerProps {
  locale: string;
}

export function ModelsManager({ locale }: ModelsManagerProps) {
  const t = useTranslations('admin');

  const [groups, setGroups] = useState<ApiKeyGroup[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({});

  /* ── Add / Edit model dialog ──────────────────── */
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingModel, setEditingModel] = useState<ModelRow | null>(null);
  const [dialogApiKeyId, setDialogApiKeyId] = useState('');
  const [formModelId, setFormModelId] = useState('');
  const [formModelName, setFormModelName] = useState('');
  const [formSortOrder, setFormSortOrder] = useState(0);
  const [saving, setSaving] = useState(false);

  /* ── Delete confirm ───────────────────────────── */
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingModel, setDeletingModel] = useState<ModelRow | null>(null);

  /* ── Fetch ─────────────────────────────────────── */
  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [keysRes, modelsRes] = await Promise.all([
        fetch('/api/admin/api-keys'),
        fetch('/api/admin/models'),
      ]);
      const keysJson = await keysRes.json();
      const modelsJson = await modelsRes.json();

      const apiKeys: { id: string; platform: string; label: string; is_active: boolean }[] = keysJson.data ?? [];
      const models: ModelRow[] = modelsJson.data ?? [];

      const grouped: ApiKeyGroup[] = apiKeys.map((k) => ({
        ...k,
        models: models.filter((m) => m.api_key_id === k.id).sort((a, b) => a.sort_order - b.sort_order),
      }));

      setGroups(grouped);
      /* auto-open all */
      const open: Record<string, boolean> = {};
      grouped.forEach((g) => { open[g.id] = true; });
      setOpenSections((prev) => ({ ...open, ...prev }));
    } catch { /* silently */ }
    finally { setIsLoading(false); }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  /* ── Open dialog ───────────────────────────────── */
  const openAdd = (apiKeyId: string) => {
    setEditingModel(null);
    setDialogApiKeyId(apiKeyId);
    setFormModelId('');
    setFormModelName('');
    setFormSortOrder(0);
    setDialogOpen(true);
  };

  const openEdit = (m: ModelRow) => {
    setEditingModel(m);
    setDialogApiKeyId(m.api_key_id);
    setFormModelId(m.model_id);
    setFormModelName(m.model_name);
    setFormSortOrder(m.sort_order);
    setDialogOpen(true);
  };

  /* ── Save ──────────────────────────────────────── */
  const handleSave = async () => {
    setSaving(true);
    try {
      if (editingModel) {
        await fetch('/api/admin/models', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editingModel.id,
            model_id: formModelId.trim(),
            model_name: formModelName.trim(),
            sort_order: formSortOrder,
          }),
        });
      } else {
        await fetch('/api/admin/models', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            api_key_id: dialogApiKeyId,
            model_id: formModelId.trim(),
            model_name: formModelName.trim(),
            sort_order: formSortOrder,
          }),
        });
      }
      setDialogOpen(false);
      fetchData();
    } finally { setSaving(false); }
  };

  /* ── Toggle active ─────────────────────────────── */
  const toggleModelActive = async (m: ModelRow) => {
    await fetch('/api/admin/models', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: m.id, is_active: !m.is_active }),
    });
    fetchData();
  };

  /* ── Delete ────────────────────────────────────── */
  const handleDelete = async () => {
    if (!deletingModel) return;
    await fetch('/api/admin/models', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: deletingModel.id }),
    });
    setDeleteOpen(false);
    setDeletingModel(null);
    fetchData();
  };

  /* ── Move (reorder) ────────────────────────────── */
  const moveModel = async (m: ModelRow, direction: 'up' | 'down') => {
    const newOrder = direction === 'up' ? m.sort_order - 1 : m.sort_order + 1;
    await fetch('/api/admin/models', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: m.id, sort_order: Math.max(0, newOrder) }),
    });
    fetchData();
  };

  const platformLabel = (p: string) => AI_PLATFORMS.find((ap) => ap.id === p)?.name ?? p;

  if (isLoading) return <LoadingSpinner size="lg" />;

  if (groups.length === 0) {
    return (
      <EmptyState
        icon={<Plus className="h-10 w-10" />}
        title={t('models.noKeys')}
        description={t('models.noKeysDesc')}
      />
    );
  }

  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <Collapsible
          key={group.id}
          open={openSections[group.id] ?? true}
          onOpenChange={(open) => setOpenSections((prev) => ({ ...prev, [group.id]: open }))}
        >
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] overflow-hidden">
            {/* Group header */}
            <CollapsibleTrigger asChild>
              <button className="flex w-full items-center justify-between px-4 py-3 hover:bg-emerald-500/[0.03] transition-colors">
                <div className="flex items-center gap-3">
                  <span className="text-sm font-semibold text-[var(--text-primary)]">{platformLabel(group.platform)}</span>
                  <span className="text-xs text-[var(--text-muted)]">— {group.label}</span>
                  <Badge
                    className={cn(
                      'text-[10px]',
                      group.is_active
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        : 'bg-gray-500/20 text-gray-400 border border-gray-500/30',
                    )}
                  >
                    {group.is_active ? t('apiKeys.active') : t('apiKeys.inactive')}
                  </Badge>
                  <span className="text-[10px] text-[var(--text-muted)]">
                    ({group.models.length} {t('models.modelsCount')})
                  </span>
                </div>
                {openSections[group.id] ? <ChevronUp className="h-4 w-4 text-[var(--text-muted)]" /> : <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />}
              </button>
            </CollapsibleTrigger>

            <CollapsibleContent>
              <div className="border-t border-[var(--border-subtle)]">
                {group.models.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[var(--text-muted)]">{t('models.noModels')}</div>
                ) : (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-primary)]">
                        <th className="px-4 py-2 text-start text-xs font-medium text-[var(--text-muted)]">{t('models.col.name')}</th>
                        <th className="px-4 py-2 text-start text-xs font-medium text-[var(--text-muted)]">{t('models.col.modelId')}</th>
                        <th className="px-4 py-2 text-center text-xs font-medium text-[var(--text-muted)]">{t('models.col.status')}</th>
                        <th className="px-4 py-2 text-center text-xs font-medium text-[var(--text-muted)]">{t('models.col.order')}</th>
                        <th className="px-4 py-2 text-center text-xs font-medium text-[var(--text-muted)]">{t('models.col.actions')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.models.map((m, idx) => (
                        <tr key={m.id} className={cn('border-b border-[var(--border-subtle)] last:border-b-0', idx % 2 === 0 ? '' : 'bg-[var(--bg-elevated)]/20')}>
                          <td className="px-4 py-2 text-xs font-medium text-[var(--text-primary)]">{m.model_name}</td>
                          <td className="px-4 py-2 text-[10px] font-mono text-[var(--text-muted)]">{m.model_id}</td>
                          <td className="px-4 py-2 text-center">
                            <button onClick={() => toggleModelActive(m)}>
                              {m.is_active ? (
                                <ToggleRight className="h-5 w-5 text-emerald-400" />
                              ) : (
                                <ToggleLeft className="h-5 w-5 text-gray-500" />
                              )}
                            </button>
                          </td>
                          <td className="px-4 py-2 text-center">
                            <div className="flex items-center justify-center gap-0.5">
                              <button onClick={() => moveModel(m, 'up')} className="p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"><ArrowUp className="h-3 w-3" /></button>
                              <span className="text-[10px] text-[var(--text-muted)] w-4 text-center">{m.sort_order}</span>
                              <button onClick={() => moveModel(m, 'down')} className="p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"><ArrowDown className="h-3 w-3" /></button>
                            </div>
                          </td>
                          <td className="px-4 py-2 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <Button variant="ghost" size="icon" className="h-6 w-6 text-[var(--text-muted)]" onClick={() => openEdit(m)}><Pencil className="h-3 w-3" /></Button>
                              <Button variant="ghost" size="icon" className="h-6 w-6 text-red-400" onClick={() => { setDeletingModel(m); setDeleteOpen(true); }}><Trash2 className="h-3 w-3" /></Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                {/* Add model button */}
                <div className="border-t border-[var(--border-subtle)] px-4 py-2">
                  <Button variant="ghost" size="sm" onClick={() => openAdd(group.id)} className="text-xs text-emerald-400 hover:text-emerald-300 gap-1">
                    <Plus className="h-3 w-3" /> {t('models.addModel')}
                  </Button>
                </div>
              </div>
            </CollapsibleContent>
          </div>
        </Collapsible>
      ))}

      {/* Add / Edit dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="bg-[var(--bg-elevated)] border-[var(--border-default)] sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[var(--text-primary)]">
              {editingModel ? t('models.editTitle') : t('models.addTitle')}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label className="text-xs text-[var(--text-secondary)]">{t('models.form.modelId')}</Label>
              <Input
                value={formModelId}
                onChange={(e) => setFormModelId(e.target.value)}
                placeholder="gpt-4o-mini"
                className="bg-[var(--bg-primary)] border-[var(--border-default)] text-[var(--text-primary)] text-sm font-mono"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs text-[var(--text-secondary)]">{t('models.form.displayName')}</Label>
              <Input
                value={formModelName}
                onChange={(e) => setFormModelName(e.target.value)}
                placeholder="GPT-4o Mini"
                className="bg-[var(--bg-primary)] border-[var(--border-default)] text-[var(--text-primary)] text-sm"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs text-[var(--text-secondary)]">{t('models.form.sortOrder')}</Label>
              <Input
                type="number"
                min={0}
                value={formSortOrder}
                onChange={(e) => setFormSortOrder(parseInt(e.target.value) || 0)}
                className="bg-[var(--bg-primary)] border-[var(--border-default)] text-[var(--text-primary)] text-sm w-24"
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setDialogOpen(false)} className="text-[var(--text-muted)]">{t('common.cancel')}</Button>
            <Button
              onClick={handleSave}
              disabled={saving || !formModelId.trim() || !formModelName.trim()}
              className="bg-emerald-600 text-white hover:bg-emerald-700 gap-2"
            >
              {saving && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />}
              {editingModel ? t('common.save') : t('models.addModel')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <ConfirmDialog
        open={deleteOpen}
        onClose={() => { setDeleteOpen(false); setDeletingModel(null); }}
        onConfirm={handleDelete}
        title={t('models.deleteTitle')}
        description={t('models.deleteDesc', { name: deletingModel?.model_name ?? '' })}
        variant="danger"
      />
    </div>
  );
}