export default function SkeletonGrid() {
  return (
    <div className='space-y-10' aria-busy='true' aria-label='正在加载导航内容'>
      {[0, 1].map((section) => (
        <div key={section} className='space-y-3.5'>
          <div className='flex items-center gap-2'>
            <div className='h-5 w-24 animate-pulse rounded-md bg-stone-300/70 dark:bg-white/8' />
            <div className='h-4 w-8 animate-pulse rounded-full bg-stone-300/50 dark:bg-white/6' />
          </div>
          <div className='grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 md:grid-cols-3 lg:grid-cols-4'>
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className='bento-surface flex items-center gap-3 rounded-2xl p-3.5'>
                <div className='h-10 w-10 shrink-0 animate-pulse rounded-xl bg-stone-200/90 dark:bg-white/8' />
                <div className='min-w-0 flex-1 space-y-2'>
                  <div className='h-3.5 w-2/3 animate-pulse rounded bg-stone-200/90 dark:bg-white/8' />
                  <div className='h-2.5 w-4/5 animate-pulse rounded bg-stone-200/60 dark:bg-white/6' />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
