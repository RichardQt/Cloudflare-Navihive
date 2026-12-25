import React, { useState, useEffect, useMemo, memo } from 'react';
import { ArrowUpRight, Pencil, Lock } from 'lucide-react';
import type { Site } from '../API/http';
import type { DensityMode } from '../constants/defaults';
import { buildFaviconProxyUrl } from '../constants/defaults';
import { getMonogramStyle, getDisplayHost } from '../utils/avatar';
import type { ViewMode } from '../hooks/useNavigationData';

interface SiteCardProps {
  site: Site;
  viewMode: ViewMode;
  density: DensityMode;
  onEdit: (site: Site) => void;
}

const SiteCard = memo(function SiteCard({ site, viewMode, density, onEdit }: SiteCardProps) {
  const proxyUrl = useMemo(() => buildFaviconProxyUrl(site.url), [site.url]);
  const primarySrc = site.icon?.trim() || proxyUrl || '';

  const [stage, setStage] = useState<'primary' | 'proxy' | 'fallback'>(() =>
    primarySrc ? 'primary' : 'fallback'
  );

  useEffect(() => {
    setStage(primarySrc ? 'primary' : 'fallback');
  }, [primarySrc]);

  const currentSrc =
    stage === 'primary'
      ? primarySrc
      : stage === 'proxy' && proxyUrl && proxyUrl !== primarySrc
        ? proxyUrl
        : null;

  const monogram = useMemo(() => getMonogramStyle(site.name || site.url), [site.name, site.url]);
  const host = useMemo(() => getDisplayHost(site.url), [site.url]);
  const subtitle = site.description?.trim() || host;
  const isCompact = density === 'compact';

  const handleImgError = () => {
    if (stage === 'primary' && proxyUrl && proxyUrl !== primarySrc) {
      setStage('proxy');
    } else {
      setStage('fallback');
    }
  };

  const handleEditClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onEdit(site);
  };

  return (
    <a
      href={site.url}
      target='_blank'
      rel='noopener noreferrer'
      title={site.notes ? `${site.name} — ${site.notes}` : site.description || site.url}
      className={`bento-surface group relative flex items-center gap-3 rounded-2xl transition-all duration-200 hover:-translate-y-0.5 hover:border-stone-400/65 hover:bg-[var(--bg-surface-hover)] hover:shadow-[0_6px_18px_-6px_rgba(28,25,23,0.1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/60 dark:hover:border-white/20 dark:hover:bg-[var(--bg-surface-hover)] dark:hover:shadow-[0_10px_24px_-8px_rgba(0,0,0,0.55)] ${
        isCompact ? 'p-2.5' : 'p-3 sm:p-3.5'
      }`}
    >
      {/* 图标底座 */}
      <div
        className={`flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-stone-900/[0.07] bg-[#f1efe9] dark:border-white/[0.08] dark:bg-white/[0.06] ${
          isCompact ? 'h-9 w-9' : 'h-10 w-10'
        }`}
      >
        {currentSrc ? (
          <img
            src={currentSrc}
            alt=''
            loading='lazy'
            decoding='async'
            onError={handleImgError}
            className={
              isCompact ? 'h-5 w-5 rounded-xs object-contain' : 'h-6 w-6 rounded-xs object-contain'
            }
          />
        ) : (
          <span
            className={`flex h-full w-full items-center justify-center text-sm font-semibold ${monogram.bg} ${monogram.text}`}
          >
            {(site.name || '?').charAt(0).toUpperCase()}
          </span>
        )}
      </div>

      {/* 文案信息 */}
      <div className='min-w-0 flex-1'>
        <div className={`flex items-center gap-1.5 ${viewMode === 'edit' ? 'pr-6' : 'pr-4'}`}>
          <span
            className={`truncate font-medium tracking-tight text-stone-900 transition-colors group-hover:text-[var(--accent)] dark:text-[#f2f0eb] ${
              isCompact ? 'text-[13px]' : 'text-[14px]'
            }`}
          >
            {site.name}
          </span>
          {site.is_public === 0 && (
            <Lock
              className='h-3 w-3 shrink-0 text-amber-700 dark:text-amber-400'
              aria-label='私密站点'
            />
          )}
        </div>

        <p
          className={`mt-0.5 text-stone-600 dark:text-[#a6a29a] ${
            isCompact ? 'truncate text-[11px]' : 'line-clamp-1 text-xs'
          }`}
        >
          {subtitle}
        </p>
      </div>

      {/* 右上角微动效：外链箭头 / 编辑按钮 */}
      {viewMode === 'edit' ? (
        <button
          type='button'
          onClick={handleEditClick}
          aria-label={`编辑 ${site.name}`}
          className='absolute top-2 right-2 inline-flex h-7 w-7 items-center justify-center rounded-lg border border-transparent bg-[#fcfbf9]/90 text-stone-500 opacity-0 shadow-2xs transition group-hover:opacity-100 hover:border-stone-300 hover:text-stone-900 focus:opacity-100 dark:bg-[#23221f]/95 dark:text-stone-400 dark:hover:border-white/15 dark:hover:text-stone-100'
        >
          <Pencil className='h-3.5 w-3.5' />
        </button>
      ) : (
        <ArrowUpRight className='pointer-events-none absolute top-3 right-3 h-3.5 w-3.5 translate-x-0.5 -translate-y-0.5 text-[var(--accent)] opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:translate-y-0 group-hover:opacity-100' />
      )}
    </a>
  );
});

export default SiteCard;
