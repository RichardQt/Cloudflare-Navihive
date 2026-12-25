import { useState, useRef, useEffect } from 'react';
import {
  Sun,
  Moon,
  Plus,
  MoreHorizontal,
  ArrowUpDown,
  Settings,
  Download,
  Upload,
  LogOut,
  LogIn,
  Check,
  X,
  LayoutGrid,
  Grid3X3,
} from 'lucide-react';
import type { DensityMode } from '../../constants/defaults';
import type { ViewMode } from '../../hooks/useNavigationData';

interface HeaderProps {
  siteName: string;
  darkMode: boolean;
  onToggleTheme: () => void;
  density: DensityMode;
  onToggleDensity: () => void;
  viewMode: ViewMode;
  isAuthenticated: boolean;
  isRefreshing: boolean;
  sortMode: 'none' | 'group' | 'site';
  onSaveGroupOrder: () => void;
  onCancelSort: () => void;
  onOpenLogin: () => void;
  onOpenAddGroup: () => void;
  onStartGroupSort: () => void;
  onOpenConfig: () => void;
  onExportData: () => void;
  onOpenImport: () => void;
  onLogout: () => void;
}

export default function Header({
  siteName,
  darkMode,
  onToggleTheme,
  density,
  onToggleDensity,
  viewMode,
  isAuthenticated,
  isRefreshing,
  sortMode,
  onSaveGroupOrder,
  onCancelSort,
  onOpenLogin,
  onOpenAddGroup,
  onStartGroupSort,
  onOpenConfig,
  onExportData,
  onOpenImport,
  onLogout,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [menuOpen]);

  const iconBtnCls =
    'inline-flex h-9 w-9 items-center justify-center rounded-xl border border-stone-300/70 bg-[var(--bg-surface)] text-stone-600 transition hover:border-stone-400/80 hover:text-stone-900 dark:border-white/10 dark:bg-white/[0.04] dark:text-stone-300 dark:hover:border-white/20 dark:hover:bg-white/[0.08] dark:hover:text-stone-100';

  return (
    <header className='sticky top-0 z-30 border-b border-stone-900/[0.07] bg-[var(--bg-canvas)]/85 backdrop-blur-md transition-colors dark:border-white/[0.07]'>
      <div className='mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8'>
        {/* 左侧品牌：温润墨黑几何 Bento 徽标 + 暖铜角标 */}
        <div className='flex min-w-0 items-center gap-2.5'>
          <div
            aria-hidden='true'
            className='flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-stone-900 text-[#f4f3ef] shadow-xs dark:bg-[#f2f0eb] dark:text-[#111110]'
          >
            <svg viewBox='0 0 20 20' fill='none' className='h-4 w-4'>
              <rect x='2.5' y='2.5' width='6.5' height='6.5' rx='1.75' fill='currentColor' />
              <rect
                x='11'
                y='2.5'
                width='6.5'
                height='6.5'
                rx='1.75'
                fill='currentColor'
                fillOpacity='0.4'
              />
              <rect
                x='2.5'
                y='11'
                width='6.5'
                height='6.5'
                rx='1.75'
                fill='currentColor'
                fillOpacity='0.4'
              />
              <rect
                x='11'
                y='11'
                width='6.5'
                height='6.5'
                rx='1.75'
                className='fill-[#e58555] dark:fill-[#b84a1e]'
              />
            </svg>
          </div>
          <h1 className='truncate text-[15px] font-semibold tracking-tight text-stone-900 sm:text-base dark:text-[#f2f0eb]'>
            {siteName || '导航站'}
          </h1>
          {isRefreshing && (
            <span
              className='h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-[var(--accent)]'
              title='正在后台同步最新数据'
            />
          )}
        </div>

        {/* 右侧工具栏 */}
        <div className='flex shrink-0 items-center gap-1.5 sm:gap-2'>
          {sortMode !== 'none' ? (
            <>
              {sortMode === 'group' && (
                <button
                  type='button'
                  onClick={onSaveGroupOrder}
                  className='inline-flex h-9 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 text-xs font-medium text-white shadow-xs transition hover:bg-[var(--accent-hover)] dark:text-[#111110]'
                >
                  <Check className='h-3.5 w-3.5' />
                  保存分组顺序
                </button>
              )}
              <button
                type='button'
                onClick={onCancelSort}
                className='inline-flex h-9 items-center gap-1.5 rounded-xl border border-stone-300/80 bg-[var(--bg-surface)] px-3 text-xs font-medium text-stone-700 transition hover:bg-stone-100 dark:border-white/12 dark:bg-white/[0.05] dark:text-stone-200 dark:hover:bg-white/10'
              >
                <X className='h-3.5 w-3.5' />
                退出排序
              </button>
            </>
          ) : viewMode === 'readonly' ? (
            <button
              type='button'
              onClick={onOpenLogin}
              className='inline-flex h-9 items-center gap-1.5 rounded-xl border border-stone-300/70 bg-[var(--bg-surface)] px-3 text-xs font-medium text-stone-700 shadow-2xs transition hover:border-stone-400/80 hover:text-stone-950 dark:border-white/10 dark:bg-white/[0.04] dark:text-stone-200 dark:hover:border-white/20 dark:hover:bg-white/[0.08]'
            >
              <LogIn className='h-3.5 w-3.5' />
              <span>管理登录</span>
            </button>
          ) : (
            <>
              <button
                type='button'
                onClick={onOpenAddGroup}
                className='inline-flex h-9 items-center gap-1.5 rounded-xl bg-stone-900 px-3 text-xs font-medium text-[#f4f3ef] shadow-2xs transition hover:bg-stone-800 dark:bg-[#f2f0eb] dark:text-[#111110] dark:hover:bg-stone-200'
              >
                <Plus className='h-3.5 w-3.5' />
                <span className='hidden sm:inline'>新增分组</span>
              </button>

              <div className='relative' ref={menuRef}>
                <button
                  type='button'
                  onClick={() => setMenuOpen((v) => !v)}
                  aria-label='管理菜单'
                  aria-expanded={menuOpen}
                  className={iconBtnCls}
                >
                  <MoreHorizontal className='h-4 w-4' />
                </button>

                {menuOpen && (
                  <div className='animate-fade-in absolute right-0 mt-2 w-44 overflow-hidden rounded-xl border border-stone-200/90 bg-[#fcfbf9] p-1 shadow-xl shadow-stone-900/10 dark:border-white/10 dark:bg-[#1c1b19] dark:shadow-black/55'>
                    <button
                      type='button'
                      onClick={() => {
                        setMenuOpen(false);
                        onStartGroupSort();
                      }}
                      className='flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-stone-700 transition hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-white/8'
                    >
                      <ArrowUpDown className='h-3.5 w-3.5 text-stone-500 dark:text-stone-400' />
                      分组排序
                    </button>
                    <button
                      type='button'
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenConfig();
                      }}
                      className='flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-stone-700 transition hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-white/8'
                    >
                      <Settings className='h-3.5 w-3.5 text-stone-500 dark:text-stone-400' />
                      网站设置
                    </button>
                    <div className='my-1 h-px bg-stone-200/70 dark:bg-white/8' />
                    <button
                      type='button'
                      onClick={() => {
                        setMenuOpen(false);
                        onExportData();
                      }}
                      className='flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-stone-700 transition hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-white/8'
                    >
                      <Download className='h-3.5 w-3.5 text-stone-500 dark:text-stone-400' />
                      导出备份
                    </button>
                    <button
                      type='button'
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenImport();
                      }}
                      className='flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-stone-700 transition hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-white/8'
                    >
                      <Upload className='h-3.5 w-3.5 text-stone-500 dark:text-stone-400' />
                      导入备份
                    </button>
                    {isAuthenticated && (
                      <>
                        <div className='my-1 h-px bg-stone-200/70 dark:bg-white/8' />
                        <button
                          type='button'
                          onClick={() => {
                            setMenuOpen(false);
                            onLogout();
                          }}
                          className='flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-rose-700 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10'
                        >
                          <LogOut className='h-3.5 w-3.5' />
                          退出登录
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </>
          )}

          {/* 密度切换 */}
          <button
            type='button'
            onClick={onToggleDensity}
            title={density === 'comfortable' ? '切换到紧凑网格' : '切换到舒适网格'}
            aria-label='切换视图密度'
            className={iconBtnCls}
          >
            {density === 'comfortable' ? (
              <Grid3X3 className='h-4 w-4' />
            ) : (
              <LayoutGrid className='h-4 w-4' />
            )}
          </button>

          {/* 主题切换 */}
          <button
            type='button'
            onClick={onToggleTheme}
            title={darkMode ? '切换到浅色模式' : '切换到深色模式'}
            aria-label={darkMode ? '切换到浅色模式' : '切换到深色模式'}
            className={iconBtnCls}
          >
            {darkMode ? <Sun className='h-4 w-4' /> : <Moon className='h-4 w-4' />}
          </button>
        </div>
      </div>
    </header>
  );
}
