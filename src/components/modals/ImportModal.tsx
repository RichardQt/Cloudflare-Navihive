import React, { useState } from 'react';
import { Upload, FileJson, Loader2 } from 'lucide-react';
import type { ExportData, ImportResult } from '../../API/http';
import ModalShell from '../ui/ModalShell';

interface ImportModalProps {
  open: boolean;
  onClose: () => void;
  onImport: (data: ExportData) => Promise<ImportResult>;
  onSuccessToast: (message: string) => void;
}

export default function ImportModal({ open, onClose, onImport, onSuccessToast }: ImportModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleClose = () => {
    setFile(null);
    setError(null);
    onClose();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) {
      setFile(selected);
      setError(null);
    }
  };

  const handleConfirmImport = async () => {
    if (!file) return;
    setLoading(true);
    setError(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as ExportData;

      if (!Array.isArray(parsed.groups)) throw new Error('导入文件缺少 groups 数组');
      if (!Array.isArray(parsed.sites)) throw new Error('导入文件缺少 sites 数组');
      if (!parsed.configs || typeof parsed.configs !== 'object') {
        throw new Error('导入文件缺少 configs 对象');
      }

      const result = await onImport(parsed);
      if (!result.success) {
        throw new Error(result.error || '导入失败');
      }

      const stats = result.stats;
      const summary = stats
        ? [
            '导入成功！',
            `分组：发现 ${stats.groups.total}，新建 ${stats.groups.created}，合并 ${stats.groups.merged}`,
            `站点：发现 ${stats.sites.total}，新建 ${stats.sites.created}，更新 ${stats.sites.updated}，跳过 ${stats.sites.skipped}`,
          ].join('\n')
        : '数据导入成功！';

      onSuccessToast(summary);
      handleClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '解析或导入失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={handleClose}
      title='导入备份数据'
      description='选择导出的 JSON 备份文件，系统将按分组与站点智能合并'
      maxWidthClass='max-w-md'
      footer={
        <>
          <button
            type='button'
            onClick={handleClose}
            className='rounded-xl border border-stone-300/80 bg-[#fcfbf9] px-3.5 py-2 text-xs font-medium text-stone-700 transition hover:bg-stone-100 dark:border-white/10 dark:bg-white/5 dark:text-stone-200 dark:hover:bg-white/10'
          >
            取消
          </button>
          <button
            type='button'
            disabled={!file || loading}
            onClick={handleConfirmImport}
            className='inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-medium text-[#f4f3ef] shadow-xs transition hover:bg-stone-800 disabled:opacity-50 dark:bg-[#f2f0eb] dark:text-[#111110] dark:hover:bg-stone-200'
          >
            {loading ? (
              <Loader2 className='h-3.5 w-3.5 animate-spin' />
            ) : (
              <Upload className='h-3.5 w-3.5' />
            )}
            {loading ? '导入中...' : '开始导入'}
          </button>
        </>
      }
    >
      <div className='space-y-4'>
        <label className='flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-stone-300 bg-[#f4f2ec]/70 px-6 py-8 text-center transition hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]/40 dark:border-white/12 dark:bg-white/[0.02] dark:hover:border-[var(--accent)] dark:hover:bg-[var(--accent-soft)]/30'>
          <FileJson className='mb-2.5 h-8 w-8 text-stone-400' />
          <span className='text-sm font-medium text-stone-800 dark:text-[#f2f0eb]'>
            {file ? file.name : '点击选择 JSON 备份文件'}
          </span>
          <span className='mt-1 text-xs text-stone-500 dark:text-[#a6a29a]'>
            {file ? `${(file.size / 1024).toFixed(1)} KB` : '支持 NaviHive 导出的 .json 文件'}
          </span>
          <input type='file' accept='.json' className='hidden' onChange={handleFileChange} />
        </label>

        {error && (
          <div className='rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-600 dark:text-rose-300'>
            {error}
          </div>
        )}
      </div>
    </ModalShell>
  );
}
