import React, { useState, useEffect } from 'react';
import { Sparkles, Trash2 } from 'lucide-react';
import type { Site, Group } from '../../API/http';
import { isSecureUrl } from '../../utils/url';
import { buildAutoIconUrl } from '../../constants/defaults';
import { getMonogramStyle } from '../../utils/avatar';
import ModalShell from '../ui/ModalShell';
import Switch from '../ui/Switch';

interface SiteModalProps {
  open: boolean;
  site: Site | null; // null = 新增
  defaultGroupId: number;
  groups: Group[];
  iconApi?: string;
  onClose: () => void;
  onCreate: (input: Partial<Site>) => Promise<void>;
  onUpdate: (site: Site) => Promise<void>;
  onDelete: (siteId: number) => Promise<void>;
}

export default function SiteModal({
  open,
  site,
  defaultGroupId,
  groups,
  iconApi,
  onClose,
  onCreate,
  onUpdate,
  onDelete,
}: SiteModalProps) {
  const isEdit = Boolean(site?.id);

  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [icon, setIcon] = useState('');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [groupId, setGroupId] = useState<number>(defaultGroupId);
  const [isPublic, setIsPublic] = useState(true);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(site?.name ?? '');
    setUrl(site?.url ?? '');
    setIcon(site?.icon ?? '');
    setDescription(site?.description ?? '');
    setNotes(site?.notes ?? '');
    setGroupId(site?.group_id ?? defaultGroupId);
    setIsPublic(site ? site.is_public !== 0 : true);
    setPreviewFailed(false);
    setError(null);
    setConfirmDelete(false);
  }, [open, site, defaultGroupId]);

  const handleAutoFetchIcon = () => {
    if (!url.trim()) {
      setError('请先填写网站地址再自动获取图标');
      return;
    }
    const generated = buildAutoIconUrl(url.trim(), iconApi);
    if (!generated) {
      setError('无法从地址中解析域名');
      return;
    }
    setError(null);
    setIcon(generated);
    setPreviewFailed(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !url.trim()) {
      setError('网站名称和链接不能为空');
      return;
    }

    const trimmedIcon = icon.trim();
    if (trimmedIcon && !trimmedIcon.startsWith('/') && !isSecureUrl(trimmedIcon)) {
      setError('图标地址仅允许 HTTPS、Data Image 或站内相对路径');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const payload = {
        name: name.trim(),
        url: url.trim(),
        icon: trimmedIcon,
        description: description.trim(),
        notes: notes.trim(),
        group_id: groupId,
        is_public: isPublic ? 1 : 0,
      };
      if (isEdit && site) {
        await onUpdate({ ...site, ...payload });
      } else {
        await onCreate({ ...payload, order_num: 9999 });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!site?.id) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setSubmitting(true);
    try {
      await onDelete(site.id);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const monogram = getMonogramStyle(name || url || 'A');
  const inputCls =
    'w-full rounded-xl border border-stone-300/80 bg-[#f4f3ef]/70 px-3 py-2 text-sm text-stone-900 outline-none transition focus:border-[var(--accent)] focus:bg-[#fcfbf9] focus:ring-4 focus:ring-[var(--accent-ring)] dark:border-white/10 dark:bg-white/[0.04] dark:text-[#f2f0eb] dark:focus:border-[var(--accent)] dark:focus:bg-[#21201d]';

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={isEdit ? '编辑站点' : '添加站点'}
      description={isEdit ? '更新书签详情、图标或所属分组' : '添加新网站到当前分组'}
      footer={
        <div className='flex w-full items-center justify-between gap-2'>
          {isEdit ? (
            <button
              type='button'
              disabled={submitting}
              onClick={handleDelete}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium transition ${
                confirmDelete
                  ? 'bg-rose-600 text-white hover:bg-rose-500'
                  : 'text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10'
              }`}
            >
              <Trash2 className='h-3.5 w-3.5' />
              {confirmDelete ? '确认删除' : '删除'}
            </button>
          ) : (
            <span />
          )}

          <div className='flex items-center gap-2'>
            <button
              type='button'
              onClick={onClose}
              className='rounded-xl border border-stone-300/80 bg-[#fcfbf9] px-3.5 py-2 text-xs font-medium text-stone-700 transition hover:bg-stone-100 dark:border-white/10 dark:bg-white/5 dark:text-stone-200 dark:hover:bg-white/10'
            >
              取消
            </button>
            <button
              type='submit'
              form='site-modal-form'
              disabled={submitting || !name.trim() || !url.trim()}
              className='rounded-xl bg-stone-900 px-4 py-2 text-xs font-medium text-[#f4f3ef] shadow-xs transition hover:bg-stone-800 disabled:opacity-50 dark:bg-[#f2f0eb] dark:text-[#111110] dark:hover:bg-stone-200'
            >
              {isEdit ? '保存更改' : '添加站点'}
            </button>
          </div>
        </div>
      }
    >
      <form id='site-modal-form' onSubmit={handleSubmit} className='space-y-3.5'>
        {error && (
          <div className='rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-600 dark:text-rose-300'>
            {error}
          </div>
        )}

        <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
          <div>
            <label className='mb-1 block text-xs font-medium text-stone-700 dark:text-stone-300'>
              网站名称 *
            </label>
            <input
              type='text'
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder='例如：GitHub'
              className={inputCls}
            />
          </div>
          <div>
            <label className='mb-1 block text-xs font-medium text-stone-700 dark:text-stone-300'>
              网站地址 *
            </label>
            <input
              type='text'
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder='https://github.com'
              className={inputCls}
            />
          </div>
        </div>

        {/* 图标与自动获取 */}
        <div>
          <label className='mb-1 block text-xs font-medium text-stone-700 dark:text-stone-300'>
            图标地址（留空自动通过 Cloudflare 边缘代理获取）
          </label>
          <div className='flex items-center gap-2'>
            <div className='flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-stone-200/80 bg-[#f1efe9] dark:border-white/10 dark:bg-white/[0.05]'>
              {icon.trim() && !previewFailed ? (
                <img
                  src={icon.trim()}
                  alt=''
                  className='h-5 w-5 object-contain'
                  onError={() => setPreviewFailed(true)}
                />
              ) : (
                <span
                  className={`flex h-full w-full items-center justify-center text-xs font-semibold ${monogram.bg} ${monogram.text}`}
                >
                  {(name || 'A').charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            <input
              type='text'
              value={icon}
              onChange={(e) => {
                setIcon(e.target.value);
                setPreviewFailed(false);
              }}
              placeholder='/api/favicon?domain=github.com'
              className={inputCls}
            />
            <button
              type='button'
              onClick={handleAutoFetchIcon}
              title='根据网站地址自动填充图标'
              className='inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border border-stone-300/80 bg-[#fcfbf9] px-2.5 text-xs font-medium text-stone-700 transition hover:bg-stone-100 dark:border-white/10 dark:bg-white/5 dark:text-stone-200 dark:hover:bg-white/10'
            >
              <Sparkles className='h-3.5 w-3.5 text-[var(--accent)]' />
              自动
            </button>
          </div>
        </div>

        {groups.length > 0 && (
          <div>
            <label className='mb-1 block text-xs font-medium text-stone-700 dark:text-stone-300'>
              所属分组
            </label>
            <select
              value={groupId}
              onChange={(e) => setGroupId(Number(e.target.value))}
              className={inputCls}
            >
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className='mb-1 block text-xs font-medium text-stone-700 dark:text-stone-300'>
            简短描述
          </label>
          <input
            type='text'
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder='留空时自动展示网站域名'
            className={inputCls}
          />
        </div>

        <div>
          <label className='mb-1 block text-xs font-medium text-stone-700 dark:text-stone-300'>
            私人备注（悬停卡片时提示，支持站内搜索）
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder='可选备注信息...'
            className={inputCls}
          />
        </div>

        <div className='rounded-xl border border-stone-200/80 bg-[#f4f2ec]/70 p-3.5 dark:border-white/8 dark:bg-white/[0.03]'>
          <Switch
            checked={isPublic}
            onChange={setIsPublic}
            label={isPublic ? '公开站点' : '私密站点'}
            description={isPublic ? '所有访客可见' : '仅管理员登录后可见'}
          />
        </div>
      </form>
    </ModalShell>
  );
}
