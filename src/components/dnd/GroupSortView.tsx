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
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Lock } from 'lucide-react';
import type { GroupWithSites } from '../../types';

interface GroupSortViewProps {
  groups: GroupWithSites[];
  onChange: (nextGroups: GroupWithSites[]) => void;
}

function SortableGroupRow({ group }: { group: GroupWithSites }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: String(group.id),
  });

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
      className={`bento-surface flex cursor-grab items-center justify-between gap-3 rounded-2xl px-4 py-3.5 select-none active:cursor-grabbing ${
        isDragging
          ? 'z-50 border-[var(--accent)] ring-2 ring-[var(--accent-ring)] shadow-xl'
          : 'hover:border-stone-400/70 dark:hover:border-white/20'
      }`}
    >
      <div className='flex items-center gap-3'>
        <GripVertical className='h-4 w-4 text-stone-400' />
        <span className='text-sm font-semibold text-stone-900 dark:text-[#f2f0eb]'>
          {group.name}
        </span>
        {group.is_public === 0 && (
          <Lock className='h-3.5 w-3.5 text-amber-600 dark:text-amber-400' />
        )}
      </div>
      <span className='rounded-full bg-[var(--bg-muted)] px-2.5 py-0.5 text-xs font-medium tabular-nums text-stone-600 dark:text-stone-300'>
        {group.sites.length} 个站点
      </span>
    </div>
  );
}

export default function GroupSortView({ groups, onChange }: GroupSortViewProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = groups.findIndex((g) => String(g.id) === String(active.id));
    const newIndex = groups.findIndex((g) => String(g.id) === String(over.id));
    if (oldIndex !== -1 && newIndex !== -1) {
      onChange(arrayMove(groups, oldIndex, newIndex));
    }
  };

  return (
    <div className='mx-auto max-w-2xl space-y-3'>
      <p className='text-xs text-stone-500 dark:text-[#a6a29a]'>
        按住拖拽下方分组即可调整顺序，完成后点击顶部「保存分组顺序」。
      </p>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext
          items={groups.map((g) => String(g.id))}
          strategy={verticalListSortingStrategy}
        >
          <div className='space-y-2.5'>
            {groups.map((group) => (
              <SortableGroupRow key={group.id} group={group} />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}
