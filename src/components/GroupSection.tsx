import { useState, useEffect, Suspense, lazy } from 'react';
import { ChevronDown, Plus, ArrowUpDown, Pencil, Lock } from 'lucide-react';
import type { Site, Group } from '../API/http';
import type { GroupWithSites } from '../types';
import type { DensityMode } from '../constants/defaults';
import type { ViewMode } from '../hooks/useNavigationData';
import SiteCard from './SiteCard';

const SiteSortGrid = lazy(() => import('./dnd/SiteSortGrid'));

interface GroupSectionProps {
  group: GroupWithSites;
  viewMode: ViewMode;
  density: DensityMode;
  isSortingThisGroup: boolean;
  isDimmed?: boolean;
  onAddSite: (groupId: number) => void;
  onEditSite: (site: Site) => void;
  onEditGroup: (group: Group) => void;
  onStartSiteSort: (groupId: number) => void;
  onSaveSiteOrder: (groupId: number, sites: Site[]) => void;
  onCancelSort: () => void;
}

export default function GroupSection({
  group,
  viewMode,
  density,
  isSortingThisGroup,
  isDimmed = false,
  onAddSite,
  onEditSite,
  onEditGroup,
  onStartSiteSort,
  onSaveSiteOrder,
  onCancelSort,
}: GroupSectionProps) {
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(`group-${group.id}-collapsed`);
      return saved ? Boolean(JSON.parse(saved)) : false;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(`group-${group.id}-collapsed`, JSON.stringify(collapsed));
    } catch {
      // ignore
    }
  }, [collapsed, group.id]);

  useEffect(() => {
    if (isSortingThisGroup && collapsed) {
      setCollapsed(false);
    }
  }, [isSortingThisGroup, collapsed]);

  const gridClass =
    density === 'compact'
      ? 'grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5'
      : 'grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 md:grid-cols-3 lg:grid-cols-4';

  return (
    <section
      id={`group-${group.id}`}
      className={`scroll-mt-24 transition-opacity duration-200 ${isDimmed ? 'opacity-60 hover:opacity-100' : ''}`}
    >
      <div className='mb-3.5 flex items-center justify-between gap-2'>
        <button
          type='button'
          onClick={() => setCollapsed((v) => !v)}
          aria-expanded={!collapsed}
          className='group/hdr inline-flex min-w-0 items-center gap-2 text-left'
        >
          <h2 className='truncate text-[15px] font-semibold tracking-tight text-stone-900 dark:text-[#f2f0eb]'>
            {group.name}
          </h2>
          <span className='rounded-full bg-stone-200/90 px-2 py-0.5 text-[11px] font-medium tabular-nums text-stone-700 dark:bg-white/[0.08] dark:text-stone-300'>
            {group.sites.length}
          </span>
          {group.is_public === 0 && (
            <span className='inline-flex items-center gap-1 rounded-full bg-amber-600/12 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'>
              <Lock className='h-2.5 w-2.5' />
              私密
            </span>
          )}
          {isSortingThisGroup && (
            <span className='rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent)]'>
              排序中
            </span>
          )}
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-stone-500 transition-transform duration-200 group-hover/hdr:text-stone-900 dark:text-stone-400 dark:group-hover/hdr:text-stone-200 ${
              collapsed ? '-rotate-90' : ''
            }`}
          />
        </button>

        {viewMode === 'edit' && !isSortingThisGroup && (
          <div className='flex shrink-0 items-center gap-1'>
            <button
              type='button'
              onClick={() => onAddSite(group.id)}
              className='inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-stone-600 transition hover:bg-stone-200/75 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-white/8 dark:hover:text-stone-100'
              title='向此分组添加站点'
            >
              <Plus className='h-3.5 w-3.5' />
              <span className='hidden sm:inline'>添加</span>
            </button>
            {group.sites.length >= 2 && (
              <button
                type='button'
                onClick={() => onStartSiteSort(group.id)}
                className='inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-stone-600 transition hover:bg-stone-200/75 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-white/8 dark:hover:text-stone-100'
                title='拖拽调整站点顺序'
              >
                <ArrowUpDown className='h-3.5 w-3.5' />
                <span className='hidden sm:inline'>排序</span>
              </button>
            )}
            <button
              type='button'
              onClick={() => onEditGroup(group)}
              className='inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-stone-600 transition hover:bg-stone-200/75 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-white/8 dark:hover:text-stone-100'
              title='编辑分组'
            >
              <Pencil className='h-3.5 w-3.5' />
              <span className='hidden sm:inline'>编辑</span>
            </button>
          </div>
        )}
      </div>

      {!collapsed &&
        (isSortingThisGroup ? (
          <Suspense
            fallback={
              <div className='bento-surface rounded-2xl p-6 text-center text-xs text-stone-500'>
                正在加载拖拽排序组件...
              </div>
            }
          >
            <SiteSortGrid
              sites={group.sites}
              density={density}
              onSave={(ordered) => onSaveSiteOrder(group.id, ordered)}
              onCancel={onCancelSort}
            />
          </Suspense>
        ) : group.sites.length > 0 ? (
          <div className={gridClass}>
            {group.sites.map((site) => (
              <SiteCard
                key={site.id}
                site={site}
                viewMode={viewMode}
                density={density}
                onEdit={onEditSite}
              />
            ))}
          </div>
        ) : (
          <div className='rounded-2xl border border-dashed border-stone-300 px-4 py-6 text-center text-xs text-stone-500 dark:border-white/10 dark:text-stone-400'>
            暂无站点
            {viewMode === 'edit' && (
              <button
                type='button'
                onClick={() => onAddSite(group.id)}
                className='ml-2 font-medium text-[var(--accent)] hover:underline'
              >
                立即添加
              </button>
            )}
          </div>
        ))}
    </section>
  );
}
