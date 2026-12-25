interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  label: string;
  description?: string;
}

export default function Switch({
  checked,
  onChange,
  disabled = false,
  label,
  description,
}: SwitchProps) {
  return (
    <div
      className={`flex items-center justify-between gap-3 ${
        disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
      }`}
      onClick={() => !disabled && onChange(!checked)}
    >
      <div className='min-w-0'>
        <div className='text-sm font-medium text-stone-800 dark:text-[#f2f0eb]'>{label}</div>
        {description && (
          <div className='mt-0.5 text-xs text-stone-500 dark:text-[#a6a29a]'>{description}</div>
        )}
      </div>
      <button
        type='button'
        role='switch'
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation();
          if (!disabled) onChange(!checked);
        }}
        className={`relative inline-flex h-5.5 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/60 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#191917] ${
          checked ? 'bg-[var(--accent)]' : 'bg-stone-300 dark:bg-white/15'
        }`}
      >
        <span
          className={`pointer-events-none block h-4.5 w-4.5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
            checked ? 'translate-x-4.5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}
