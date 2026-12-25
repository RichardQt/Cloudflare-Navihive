import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalShellProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export default function ModalShell({
  open,
  onClose,
  title,
  description,
  maxWidthClass = 'max-w-lg',
  children,
  footer,
}: ModalShellProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className='fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6'
      role='dialog'
      aria-modal='true'
      aria-labelledby='modal-title'
      data-navihive-modal='true'
    >
      <div
        className='fixed inset-0 bg-stone-950/45 backdrop-blur-xs transition-opacity'
        onClick={onClose}
      />
      <div
        className={`relative z-10 flex max-h-[88vh] w-full ${maxWidthClass} animate-fade-in flex-col overflow-hidden rounded-2xl border border-stone-200/90 bg-[#fcfbf9] shadow-2xl shadow-stone-950/15 dark:border-white/10 dark:bg-[#191917] dark:shadow-black/60`}
      >
        <div className='flex items-start justify-between gap-4 border-b border-stone-200/70 px-5 py-4 dark:border-white/8'>
          <div>
            <h2
              id='modal-title'
              className='text-base font-semibold tracking-tight text-stone-900 dark:text-[#f2f0eb]'
            >
              {title}
            </h2>
            {description && (
              <p className='mt-0.5 text-xs text-stone-500 dark:text-[#a6a29a]'>{description}</p>
            )}
          </div>
          <button
            type='button'
            onClick={onClose}
            aria-label='关闭弹窗'
            className='rounded-lg p-1.5 text-stone-400 transition-colors hover:bg-stone-200/70 hover:text-stone-800 dark:hover:bg-white/8 dark:hover:text-stone-200'
          >
            <X className='h-4 w-4' />
          </button>
        </div>

        <div className='flex-1 overflow-y-auto px-5 py-4'>{children}</div>

        {footer && (
          <div className='flex items-center justify-end gap-2.5 border-t border-stone-200/70 bg-[#f4f2ec]/70 px-5 py-3.5 dark:border-white/8 dark:bg-white/[0.02]'>
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
