import React, { useState } from 'react';
import { Lock, Loader2, X } from 'lucide-react';

interface LoginModalProps {
  open: boolean;
  fullscreen?: boolean;
  onClose?: () => void;
  onLogin: (
    username: string,
    password: string,
    rememberMe: boolean
  ) => Promise<{ success: boolean; message?: string }>;
}

export default function LoginModal({
  open,
  fullscreen = false,
  onClose,
  onLogin,
}: LoginModalProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) return;
    setLoading(true);
    setError(null);
    try {
      const res = await onLogin(username.trim(), password, rememberMe);
      if (res.success) {
        setUsername('');
        setPassword('');
        onClose?.();
      } else {
        setError(res.message || '用户名或密码错误');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '登录请求失败');
    } finally {
      setLoading(false);
    }
  };

  const card = (
    <div className='relative z-10 w-full max-w-sm animate-fade-in overflow-hidden rounded-2xl border border-stone-200/90 bg-[#fcfbf9] p-6 shadow-2xl shadow-stone-950/15 dark:border-white/10 dark:bg-[#191917] dark:shadow-black/60'>
      {!fullscreen && onClose && (
        <button
          type='button'
          onClick={onClose}
          aria-label='关闭登录窗口'
          className='absolute top-4 right-4 rounded-lg p-1.5 text-stone-400 transition hover:bg-stone-200/70 hover:text-stone-800 dark:hover:bg-white/8 dark:hover:text-stone-200'
        >
          <X className='h-4 w-4' />
        </button>
      )}

      <div className='mb-6 flex flex-col items-center text-center'>
        <div className='mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-stone-900 text-[#f4f3ef] shadow-sm dark:bg-[#f2f0eb] dark:text-[#111110]'>
          <Lock className='h-5 w-5' />
        </div>
        <h2 className='text-lg font-semibold tracking-tight text-stone-900 dark:text-[#f2f0eb]'>
          管理员登录
        </h2>
        <p className='mt-1 text-xs text-stone-500 dark:text-[#a6a29a]'>
          登录后可编辑分组、书签与私密内容
        </p>
      </div>

      {error && (
        <div className='mb-4 rounded-xl border border-rose-600/25 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300'>
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className='space-y-4'>
        <div>
          <label
            htmlFor='login-username'
            className='mb-1.5 block text-xs font-medium text-stone-700 dark:text-stone-300'
          >
            用户名
          </label>
          <input
            id='login-username'
            type='text'
            required
            autoFocus
            autoComplete='username'
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            disabled={loading}
            placeholder='请输入管理员用户名'
            className='w-full rounded-xl border border-stone-300/80 bg-[#f4f3ef]/70 px-3.5 py-2.5 text-sm text-stone-900 outline-none transition focus:border-[var(--accent)] focus:bg-[#fcfbf9] focus:ring-4 focus:ring-[var(--accent-ring)] dark:border-white/10 dark:bg-white/[0.04] dark:text-[#f2f0eb] dark:focus:border-[var(--accent)] dark:focus:bg-[#21201d]'
          />
        </div>

        <div>
          <label
            htmlFor='login-password'
            className='mb-1.5 block text-xs font-medium text-stone-700 dark:text-stone-300'
          >
            密码
          </label>
          <input
            id='login-password'
            type='password'
            required
            autoComplete='current-password'
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={loading}
            placeholder='请输入密码'
            className='w-full rounded-xl border border-stone-300/80 bg-[#f4f3ef]/70 px-3.5 py-2.5 text-sm text-stone-900 outline-none transition focus:border-[var(--accent)] focus:bg-[#fcfbf9] focus:ring-4 focus:ring-[var(--accent-ring)] dark:border-white/10 dark:bg-white/[0.04] dark:text-[#f2f0eb] dark:focus:border-[var(--accent)] dark:focus:bg-[#21201d]'
          />
        </div>

        <label className='flex cursor-pointer items-center gap-2 text-xs text-stone-600 select-none dark:text-[#a6a29a]'>
          <input
            type='checkbox'
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            disabled={loading}
            className='h-4 w-4 rounded border-stone-300 accent-[var(--accent)] dark:border-white/20 dark:bg-white/5'
          />
          记住我（30 天内免登录）
        </label>

        <button
          type='submit'
          disabled={loading || !username.trim() || !password}
          className='flex w-full items-center justify-center gap-2 rounded-xl bg-stone-900 py-2.5 text-sm font-medium text-[#f4f3ef] shadow-sm transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#f2f0eb] dark:text-[#111110] dark:hover:bg-stone-200'
        >
          {loading && <Loader2 className='h-4 w-4 animate-spin' />}
          {loading ? '正在验证...' : '登录'}
        </button>
      </form>
    </div>
  );

  if (fullscreen) {
    return (
      <div className='flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-4'>
        {card}
      </div>
    );
  }

  return (
    <div
      className='fixed inset-0 z-50 flex items-center justify-center p-4'
      role='dialog'
      aria-modal='true'
      data-navihive-modal='true'
    >
      <div className='fixed inset-0 bg-stone-950/45 backdrop-blur-xs' onClick={onClose} />
      {card}
    </div>
  );
}
