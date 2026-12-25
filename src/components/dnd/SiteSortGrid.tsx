import { useState, useEffect, useMemo } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Check, X } from 'lucide-react';
import type { Site } from '../../API/http';
import type { DensityMode } from '../../constants/defaults';
import { buildFaviconProxyUrl } from '../../constants/defaults';
import { getDisplayHost, getMonogramStyle } from '../../utils/avatar';

interface SiteSortGridProps {
  sites: Site[];
  density?: DensityMode;
  onSave: (orderedSites: Site[]) => void;
  onCancel: () => void;
}

function SortableSiteTile({ site, density }: { site: Site; density: DensityMode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `site-${site.id}`,
  });

  const proxyUrl = useMemo(() => buildFaviconProxyUrl(site.url), [site.url]);
  const primarySrc = site.icon?.trim() || proxyUrl || '';
  const [imgFailed, setImgFailed] = useState(false);
  const monogram = useMemo(() => getMonogramStyle(site.name || site.url), [site.name, site.url]);
  const isCompact = density === 'compact';

  const style = {
    transform: CSS.Transform.toString(transform),
    transition: isDragging ? undefined : transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={`bento-surface flex cursor-grab items-center gap-2.5 rounded-2xl select-none active:cursor-grabbing ${
        isCompact ? 'p-2.5' : 'p-3 sm:p-3.5'
      } ${
        isDragging
          ? 'z-50 border-[var(--accent)] ring-2 ring-[var(--accent-ring)] shadow-xl'
          : 'border-dashed border-[var(--accent)]/45 hover:border-[var(--accent)]/85'
      }`}
    >
      <GripVertical className='h-4 w-4 shrink-0 text-stone-400 dark:text-stone-500' />

      <div
        className={`flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-stone-900/[0.07] bg-[#f1efe9] dark:border-white/[0.08] dark:bg-white/[0.06] ${
          isCompact ? 'h-8 w-8' : 'h-9 w-9'
        }`}
      >
        {primarySrc && !imgFailed ? (
          <img
            src={primarySrc}
            alt=''
            loading='lazy'
            decoding='async'
            onError={() => setImgFailed(true)}
            className='h-5 w-5 rounded-xs object-contain'
          />
        ) : (
          <span
            className={`flex h-full w-full items-center justify-center text-xs font-semibold ${monogram.bg} ${monogram.text}`}
          >
            {(site.name || '?').charAt(0).toUpperCase()}
          </span>
        )}
      </div>

      <div className='min-w-0 flex-1'>
        <div
          className={`truncate font-medium text-stone-900 dark:text-[#f2f0eb] ${
            isCompact ? 'text-[13px]' : 'text-[14px]'
          }`}
        >
          {site.name}
        </div>
        <div
          className={`truncate text-stone-500 dark:text-[#a6a29a] ${
            isCompact ? 'text-[11px]' : 'text-xs'
          }`}
        >
          {site.description || getDisplayHost(site.url)}
        </div>
      </div>
    </div>
  );
}

export default function SiteSortGrid({
  sites,
  density = 'comfortable',
  onSave,
  onCancel,
}: SiteSortGridProps) {
  const [items, setItems] = useState<Site[]>(sites);

  useEffect(() => {
    setItems(sites);
  }, [sites]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIdx = items.findIndex((s) => `site-${s.id}` === String(active.id));
    const newIdx = items.findIndex((s) => `site-${s.id}` === String(over.id));
    if (oldIdx !== -1 && newIdx !== -1) {
      setItems((prev) => arrayMove(prev, oldIdx, newIdx));
    }
  };

  const gridClass =
    density === 'compact'
      ? 'grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5'
      : 'grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 md:grid-cols-3 lg:grid-cols-4';

  return (
    <div className='rounded-2xl border border-[var(--accent)]/35 bg-[var(--accent-soft)]/50 p-3.5 sm:p-4'>
      <div className='mb-3 flex flex-wrap items-center justify-between gap-2'>
        <span className='text-xs font-medium text-[var(--accent)]'>
          按住卡片拖动调整位置，其他分组保持可见
        </span>
        <div className='flex items-center gap-2'>
          <button
            type='button'
            onClick={onCancel}
            className='inline-flex items-center gap-1 rounded-lg border border-stone-300/80 bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-stone-700 transition hover:bg-stone-100 dark:border-white/10 dark:bg-white/[0.05] dark:text-stone-200 dark:hover:bg-white/10'
          >
            <X className='h-3.5 w-3.5' />
            取消
          </button>
          <button
            type='button'
            onClick={() => onSave(items)}
            className='inline-flex items-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-1 text-xs font-medium text-white shadow-xs transition hover:bg-[var(--accent-hover)] dark:text-[#111110]'
          >
            <Check className='h-3.5 w-3.5' />
            保存排序
          </button>
        </div>
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={items.map((s) => `site-${s.id}`)} strategy={rectSortingStrategy}>
          <div className={gridClass}>
            {items.map((site) => (
              <SortableSiteTile key={site.id} site={site} density={density} />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}
