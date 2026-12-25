import { Lock } from 'lucide-react';
import type { GroupWithSites } from '../types';

interface CategoryBarProps {
  groups: GroupWithSites[];
  activeGroupId: number | null;
  onSelectGroup: (groupId: number | null) => void;
}

export default function CategoryBar({ groups, activeGroupId, onSelectGroup }: CategoryBarProps) {
  if (groups.length <= 1) return null;

  const totalSites = groups.reduce((acc, g) => acc + (g.sites?.length || 0), 0);

  return (
    <nav
      aria-label='分组筛选'
      className='no-scrollbar -mx-1 flex items-center gap-2 overflow-x-auto px-1 py-1 sm:justify-center'
    >
      <button
        type='button'
        onClick={() => onSelectGroup(null)}
        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
          activeGroupId === null
            ? 'bg-stone-900 text-[#f4f3ef] shadow-xs dark:bg-[#f2f0eb] dark:text-[#111110]'
            : 'bento-surface text-stone-700 hover:border-stone-400/70 hover:text-stone-950 dark:text-stone-300 dark:hover:border-white/22 dark:hover:text-[#f2f0eb]'
        }`}
      >
        <span>全部</span>
        <span
          className={`text-[11px] tabular-nums ${
            activeGroupId === null
              ? 'text-stone-300 dark:text-stone-600'
              : 'text-stone-500 dark:text-stone-400'
          }`}
        >
          {totalSites}
        </span>
      </button>

      {groups.map((group) => {
        const isActive = activeGroupId === group.id;
        return (
          <button
            key={group.id}
            type='button'
            onClick={() => onSelectGroup(isActive ? null : group.id)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
              isActive
                ? 'bg-stone-900 text-[#f4f3ef] shadow-xs dark:bg-[#f2f0eb] dark:text-[#111110]'
                : 'bento-surface text-stone-700 hover:border-stone-400/70 hover:text-stone-950 dark:text-stone-300 dark:hover:border-white/22 dark:hover:text-[#f2f0eb]'
            }`}
          >
            {group.is_public === 0 && <Lock className='h-3 w-3 opacity-80' />}
            <span>{group.name}</span>
            <span
              className={`text-[11px] tabular-nums ${
                isActive
                  ? 'text-stone-300 dark:text-stone-600'
                  : 'text-stone-500 dark:text-stone-400'
              }`}
            >
              {group.sites.length}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
