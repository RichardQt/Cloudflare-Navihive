import React, { useState, useEffect } from 'react';
import { Trash2, AlertTriangle } from 'lucide-react';
import type { Group } from '../../API/http';
import ModalShell from '../ui/ModalShell';
import Switch from '../ui/Switch';

interface GroupModalProps {
  open: boolean;
  group: Group | null; // null = 新增分组，非 null = 编辑分组
  onClose: () => void;
  onCreate: (input: Partial<Group>) => Promise<void>;
  onUpdate: (group: Group) => Promise<void>;
  onDelete: (groupId: number) => Promise<void>;
}

export default function GroupModal({
  open,
  group,
  onClose,
  onCreate,
  onUpdate,
  onDelete,
}: GroupModalProps) {
  const [name, setName] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const isEdit = Boolean(group?.id);

  useEffect(() => {
    if (!open) return;
    setName(group?.name ?? '');
    setIsPublic(group ? group.is_public !== 0 : true);
    setConfirmDelete(false);
  }, [open, group]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      if (isEdit && group) {
        await onUpdate({ ...group, name: name.trim(), is_public: isPublic ? 1 : 0 });
      } else {
        await onCreate({ name: name.trim(), is_public: isPublic ? 1 : 0 });
      }
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!group?.id) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setSubmitting(true);
    try {
      await onDelete(group.id);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={isEdit ? '编辑分组' : '新增分组'}
      description={isEdit ? '修改分组名称或访问权限' : '创建一个新的书签分组'}
      maxWidthClass='max-w-md'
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
              {confirmDelete ? '确认删除分组' : '删除'}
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
              form='group-modal-form'
              disabled={submitting || !name.trim()}
              className='rounded-xl bg-stone-900 px-4 py-2 text-xs font-medium text-[#f4f3ef] shadow-xs transition hover:bg-stone-800 disabled:opacity-50 dark:bg-[#f2f0eb] dark:text-[#111110] dark:hover:bg-stone-200'
            >
              {isEdit ? '保存' : '创建'}
            </button>
          </div>
        </div>
      }
    >
      <form id='group-modal-form' onSubmit={handleSubmit} className='space-y-4'>
        <div>
          <label
            htmlFor='group-name-input'
            className='mb-1.5 block text-xs font-medium text-stone-700 dark:text-stone-300'
          >
            分组名称
          </label>
          <input
            id='group-name-input'
            type='text'
            autoFocus
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder='例如：常用工具、开发文档'
            className='w-full rounded-xl border border-stone-300/80 bg-[#f4f3ef]/70 px-3.5 py-2.5 text-sm text-stone-900 outline-none transition focus:border-[var(--accent)] focus:bg-[#fcfbf9] focus:ring-4 focus:ring-[var(--accent-ring)] dark:border-white/10 dark:bg-white/[0.04] dark:text-[#f2f0eb] dark:focus:border-[var(--accent)] dark:focus:bg-[#21201d]'
          />
        </div>

        <div className='rounded-xl border border-stone-200/80 bg-[#f4f2ec]/70 p-3.5 dark:border-white/8 dark:bg-white/[0.03]'>
          <Switch
            checked={isPublic}
            onChange={setIsPublic}
            label={isPublic ? '公开分组' : '私密分组'}
            description={isPublic ? '所有访客都可以看到此分组' : '仅管理员登录后可见'}
          />
        </div>

        {confirmDelete && group && (
          <div className='flex items-start gap-2.5 rounded-xl border border-rose-500/25 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300'>
            <AlertTriangle className='mt-0.5 h-4 w-4 shrink-0' />
            <p>
              确定要删除「<strong>{group.name}</strong>
              」吗？该分组下的所有站点也会一并删除且不可撤销。
            </p>
          </div>
        )}
      </form>
    </ModalShell>
  );
}
