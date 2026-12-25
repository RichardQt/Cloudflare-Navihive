import { useEffect } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import type { ToastMessage } from '../../hooks/useNavigationData';

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export default function Toast({ toast, onDismiss }: ToastProps) {
  useEffect(() => {
    if (!toast) return;
    const duration = toast.text.includes('\n') ? 6000 : 3200;
    const timer = setTimeout(onDismiss, duration);
    return () => clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;

  const styles = {
    success:
      'border-emerald-700/20 bg-[#fcfbf9]/96 text-stone-800 dark:border-emerald-400/20 dark:bg-[#191b18]/96 dark:text-[#f2f0eb]',
    error:
      'border-rose-700/25 bg-[#fcfbf9]/96 text-rose-800 dark:border-rose-400/25 dark:bg-[#201717]/96 dark:text-rose-200',
    info: 'border-stone-300/80 bg-[#fcfbf9]/96 text-stone-800 dark:border-white/12 dark:bg-[#1c1b19]/96 dark:text-[#f2f0eb]',
  }[toast.type];

  const Icon =
    toast.type === 'success' ? CheckCircle2 : toast.type === 'error' ? AlertCircle : Info;

  const iconColor =
    toast.type === 'success'
      ? 'text-emerald-700 dark:text-emerald-400'
      : toast.type === 'error'
        ? 'text-rose-600 dark:text-rose-400'
        : 'text-[var(--accent)]';

  return (
    <div className='pointer-events-none fixed top-4 right-4 left-4 z-[70] flex justify-center'>
      <div
        role='status'
        className={`pointer-events-auto flex max-w-md animate-fade-in items-start gap-2.5 rounded-xl border px-4 py-2.5 text-sm shadow-lg shadow-stone-900/10 backdrop-blur-md dark:shadow-black/45 ${styles}`}
      >
        <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} />
        <span className='leading-relaxed whitespace-pre-line'>{toast.text}</span>
        <button
          type='button'
          onClick={onDismiss}
          aria-label='关闭提示'
          className='ml-1 rounded p-0.5 text-stone-400 transition-colors hover:text-stone-800 dark:hover:text-stone-200'
        >
          <X className='h-3.5 w-3.5' />
        </button>
      </div>
    </div>
  );
}
