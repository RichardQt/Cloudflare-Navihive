import React, { useState, useEffect } from 'react';
import { DEFAULT_ICON_API } from '../../constants/defaults';
import ModalShell from '../ui/ModalShell';
import Switch from '../ui/Switch';

interface ConfigModalProps {
  open: boolean;
  configs: Record<string, string>;
  onClose: () => void;
  onSave: (nextConfigs: Record<string, string>) => Promise<void>;
}

export default function ConfigModal({ open, configs, onClose, onSave }: ConfigModalProps) {
  const [form, setForm] = useState<Record<string, string>>(configs);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setForm({ ...configs });
  }, [open, configs]);

  const setField = (key: string, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(form);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    'w-full rounded-xl border border-stone-300/80 bg-[#f4f3ef]/70 px-3 py-2 text-sm text-stone-900 outline-none transition focus:border-[var(--accent)] focus:bg-[#fcfbf9] focus:ring-4 focus:ring-[var(--accent-ring)] dark:border-white/10 dark:bg-white/[0.04] dark:text-[#f2f0eb] dark:focus:border-[var(--accent)] dark:focus:bg-[#21201d]';

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title='网站设置'
      description='自定义标题、背景壁纸、搜索栏与样式（一次批量保存并刷新边缘缓存）'
      maxWidthClass='max-w-xl'
      footer={
        <>
          <button
            type='button'
            onClick={onClose}
            className='rounded-xl border border-stone-300/80 bg-[#fcfbf9] px-3.5 py-2 text-xs font-medium text-stone-700 transition hover:bg-stone-100 dark:border-white/10 dark:bg-white/5 dark:text-stone-200 dark:hover:bg-white/10'
          >
            取消
          </button>
          <button
            type='submit'
            form='config-modal-form'
            disabled={saving}
            className='rounded-xl bg-stone-900 px-4 py-2 text-xs font-medium text-[#f4f3ef] shadow-xs transition hover:bg-stone-800 disabled:opacity-50 dark:bg-[#f2f0eb] dark:text-[#111110] dark:hover:bg-stone-200'
          >
            {saving ? '保存中...' : '保存设置'}
          </button>
        </>
      }
    >
      <form id='config-modal-form' onSubmit={handleSubmit} className='space-y-5'>
        {/* 基本信息 */}
        <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
          <div>
            <label className='mb-1 block text-xs font-medium text-stone-700 dark:text-stone-300'>
              浏览器标题
            </label>
            <input
              type='text'
              value={form['site.title'] || ''}
              onChange={(e) => setField('site.title', e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className='mb-1 block text-xs font-medium text-stone-700 dark:text-stone-300'>
              页面展示名称
            </label>
            <input
              type='text'
              value={form['site.name'] || ''}
              onChange={(e) => setField('site.name', e.target.value)}
              className={inputCls}
            />
          </div>
        </div>

        {/* 图标 API */}
        <div>
          <div className='mb-1 flex items-center justify-between'>
            <label className='text-xs font-medium text-stone-700 dark:text-stone-300'>
              图标获取 API（支持 {'{domain}'} 占位符）
            </label>
            <button
              type='button'
              onClick={() => setField('site.iconApi', DEFAULT_ICON_API)}
              className='text-[11px] font-medium text-[var(--accent)] hover:underline'
            >
              使用内置 CF 边缘代理
            </button>
          </div>
          <input
            type='text'
            value={form['site.iconApi'] || ''}
            onChange={(e) => setField('site.iconApi', e.target.value)}
            placeholder={DEFAULT_ICON_API}
            className={inputCls}
          />
        </div>

        {/* 壁纸设置 */}
        <div className='space-y-3 rounded-xl border border-stone-200/80 bg-[#f4f2ec]/70 p-3.5 dark:border-white/8 dark:bg-white/[0.03]'>
          <div>
            <label className='mb-1 block text-xs font-medium text-stone-700 dark:text-stone-300'>
              背景壁纸 URL（HTTPS 图片地址，留空为极简纯色）
            </label>
            <input
              type='url'
              value={form['site.backgroundImage'] || ''}
              onChange={(e) => setField('site.backgroundImage', e.target.value)}
              placeholder='https://example.com/wallpaper.jpg'
              className={inputCls}
            />
          </div>
          <div>
            <div className='mb-1 flex items-center justify-between text-xs'>
              <span className='font-medium text-stone-700 dark:text-stone-300'>壁纸清晰度</span>
              <span className='font-mono text-stone-500 dark:text-stone-400'>
                {Math.round(Number(form['site.backgroundOpacity'] || '0.25') * 100)}%
              </span>
            </div>
            <input
              type='range'
              min={0.05}
              max={0.9}
              step={0.05}
              value={Number(form['site.backgroundOpacity'] || '0.25')}
              onChange={(e) => setField('site.backgroundOpacity', e.target.value)}
              className='w-full accent-[var(--accent)]'
            />
          </div>
        </div>

        {/* 搜索框开关 */}
        <div className='space-y-3 rounded-xl border border-stone-200/80 bg-[#f4f2ec]/70 p-3.5 dark:border-white/8 dark:bg-white/[0.03]'>
          <Switch
            checked={form['site.searchBoxEnabled'] === 'true'}
            onChange={(v) => setField('site.searchBoxEnabled', v ? 'true' : 'false')}
            label='启用搜索框'
            description='显示顶部 Spotlight 聚合搜索栏'
          />

          {form['site.searchBoxEnabled'] === 'true' && (
            <div className='border-t border-stone-200/70 pt-3 dark:border-white/8'>
              <Switch
                checked={form['site.searchBoxGuestEnabled'] === 'true'}
                onChange={(v) => setField('site.searchBoxGuestEnabled', v ? 'true' : 'false')}
                label='访客可用搜索框'
                description='允许未登录访客搜索公开书签与网页'
              />
            </div>
          )}
        </div>

        {/* 自定义 CSS */}
        <div>
          <label className='mb-1 block text-xs font-medium text-stone-700 dark:text-stone-300'>
            自定义 CSS（自动进行安全 XSS 过滤）
          </label>
          <textarea
            rows={4}
            value={form['site.customCss'] || ''}
            onChange={(e) => setField('site.customCss', e.target.value)}
            placeholder='/* 例如微调卡片圆角或字体 */'
            className={`${inputCls} font-mono text-xs`}
          />
        </div>
      </form>
    </ModalShell>
  );
}
