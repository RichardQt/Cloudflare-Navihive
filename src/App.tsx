import { useState, useEffect, useMemo, Suspense, lazy } from 'react';
import { Plus, Compass } from 'lucide-react';
import type { Group, Site } from './API/http';
import type { GroupWithSites } from './types';
import { sanitizeCSS, isSecureUrl } from './utils/url';
import type { SearchResultItem } from './utils/search';
import { useTheme, useDensity } from './hooks/useTheme';
import { useNavigationData } from './hooks/useNavigationData';
import Header from './components/layout/Header';
import SearchBox from './components/SearchBox';
import CommandPalette from './components/CommandPalette';
import CategoryBar from './components/CategoryBar';
import GroupSection from './components/GroupSection';
import SkeletonGrid from './components/SkeletonGrid';
import Toast from './components/ui/Toast';

// 纯管理端 & 拖拽模块按需懒加载，访客首屏 0 字节开销
const LoginModal = lazy(() => import('./components/modals/LoginModal'));
const GroupModal = lazy(() => import('./components/modals/GroupModal'));
const SiteModal = lazy(() => import('./components/modals/SiteModal'));
const ConfigModal = lazy(() => import('./components/modals/ConfigModal'));
const ImportModal = lazy(() => import('./components/modals/ImportModal'));
const GroupSortView = lazy(() => import('./components/dnd/GroupSortView'));

export default function App() {
  const { darkMode, toggleTheme } = useTheme();
  const { density, toggleDensity } = useDensity();
  const {
    groups,
    configs,
    initialLoading,
    isRefreshing,
    isAuthenticated,
    authRequiredForRead,
    viewMode,
    toast,
    showToast,
    dismissToast,
    login,
    logout,
    createGroup,
    updateGroup,
    deleteGroup,
    createSite,
    updateSite,
    deleteSite,
    saveGroupOrder,
    saveSiteOrder,
    saveConfigs,
    exportData,
    importData,
  } = useNavigationData();

  // 分组筛选
  const [activeGroupId, setActiveGroupId] = useState<number | null>(null);

  // 排序状态
  const [sortMode, setSortMode] = useState<'none' | 'group' | 'site'>('none');
  const [sortingGroupId, setSortingGroupId] = useState<number | null>(null);
  const [draftGroups, setDraftGroups] = useState<GroupWithSites[]>([]);

  // 弹窗状态
  const [loginOpen, setLoginOpen] = useState(false);
  const [groupModal, setGroupModal] = useState<{ open: boolean; group: Group | null }>({
    open: false,
    group: null,
  });
  const [siteModal, setSiteModal] = useState<{
    open: boolean;
    site: Site | null;
    groupId: number;
  }>({ open: false, site: null, groupId: 0 });
  const [configOpen, setConfigOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  // 文档标题同步
  useEffect(() => {
    document.title = configs['site.title'] || 'NaviHive 导航站';
  }, [configs]);

  // 安全的自定义 CSS 注入
  useEffect(() => {
    const css = sanitizeCSS(configs['site.customCss'] || '');
    let el = document.getElementById('custom-style') as HTMLStyleElement | null;
    if (!css) {
      el?.remove();
      return;
    }
    if (!el) {
      el = document.createElement('style');
      el.id = 'custom-style';
      document.head.appendChild(el);
    }
    el.textContent = css;
    return () => {
      document.getElementById('custom-style')?.remove();
    };
  }, [configs]);

  // 若选中的分组被删除，回到「全部」
  useEffect(() => {
    if (activeGroupId !== null && !groups.some((g) => g.id === activeGroupId)) {
      setActiveGroupId(null);
    }
  }, [groups, activeGroupId]);

  const flatGroups = useMemo<Group[]>(
    () =>
      groups.map((g) => ({
        id: g.id,
        name: g.name,
        order_num: g.order_num,
        is_public: g.is_public,
        created_at: g.created_at,
        updated_at: g.updated_at,
      })),
    [groups]
  );

  const flatSites = useMemo<Site[]>(() => groups.flatMap((g) => g.sites || []), [groups]);

  const visibleGroups = useMemo(() => {
    if (activeGroupId !== null) {
      return groups.filter((g) => g.id === activeGroupId);
    }
    return groups;
  }, [groups, activeGroupId]);

  const showSearchBox = useMemo(() => {
    if (configs['site.searchBoxEnabled'] !== 'true') return false;
    if (viewMode === 'readonly' && configs['site.searchBoxGuestEnabled'] !== 'true') {
      return false;
    }
    return true;
  }, [configs, viewMode]);

  // 全局快捷键：Ctrl+K / Cmd+K / Alt+K / `/` 呼出居中 Spotlight 搜索面板
  useEffect(() => {
    if (!showSearchBox || authRequiredForRead) return;

    const isEditableTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const onGlobalKey = (e: KeyboardEvent) => {
      // 其他业务弹窗（登录、编辑、设置等）打开时不呼出搜索面板
      const otherModal = document.querySelector(
        '[data-navihive-modal="true"]:not([data-command-palette="true"])'
      );
      if (otherModal) return;

      const isKeyK = e.code === 'KeyK' || e.key.toLowerCase() === 'k';
      const isCombo =
        ((e.ctrlKey || e.metaKey) && !e.altKey && isKeyK) ||
        (e.altKey && !e.ctrlKey && !e.metaKey && isKeyK);

      if (isCombo) {
        e.preventDefault();
        e.stopPropagation();
        setCommandPaletteOpen((prev) => !prev);
        return;
      }

      const isSlash =
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !e.shiftKey &&
        (e.key === '/' || e.code === 'Slash');

      if (isSlash && !commandPaletteOpen && !isEditableTarget(e.target)) {
        e.preventDefault();
        e.stopPropagation();
        setCommandPaletteOpen(true);
      }
    };

    window.addEventListener('keydown', onGlobalKey, { capture: true });
    return () => window.removeEventListener('keydown', onGlobalKey, { capture: true });
  }, [showSearchBox, authRequiredForRead, commandPaletteOpen]);

  const wallpaperUrl =
    configs['site.backgroundImage'] && isSecureUrl(configs['site.backgroundImage'])
      ? configs['site.backgroundImage']
      : '';
  const wallpaperOpacity = Math.min(
    0.9,
    Math.max(0.05, Number(configs['site.backgroundOpacity'] || '0.25'))
  );

  const handleStartGroupSort = () => {
    setDraftGroups(groups);
    setSortMode('group');
    setSortingGroupId(null);
  };

  const handleSaveGroupOrder = async () => {
    await saveGroupOrder(draftGroups);
    setSortMode('none');
  };

  const handleStartSiteSort = (groupId: number) => {
    setSortMode('site');
    setSortingGroupId(groupId);
  };

  const handleSaveSiteOrder = async (groupId: number, orderedSites: Site[]) => {
    await saveSiteOrder(groupId, orderedSites);
    setSortMode('none');
    setSortingGroupId(null);
  };

  const handleCancelSort = () => {
    setSortMode('none');
    setSortingGroupId(null);
  };

  const handleSearchResultClick = (item: SearchResultItem) => {
    const targetGroupId = item.type === 'group' ? item.id : item.groupId;
    if (targetGroupId) {
      if (activeGroupId !== null && activeGroupId !== targetGroupId) {
        setActiveGroupId(null);
      }
      requestAnimationFrame(() => {
        document
          .getElementById(`group-${targetGroupId}`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  };

  // 全站强制登录模式（AUTH_REQUIRED_FOR_READ=true 且未登录）
  if (!initialLoading && authRequiredForRead) {
    return (
      <>
        <Toast toast={toast} onDismiss={dismissToast} />
        <Suspense fallback={null}>
          <LoginModal open fullscreen onLogin={login} />
        </Suspense>
      </>
    );
  }

  return (
    <div
      className={`relative min-h-screen transition-colors ${wallpaperUrl ? 'has-wallpaper' : ''}`}
    >
      {/* 可选自定义壁纸 + 柔和暗角蒙版 */}
      {wallpaperUrl && (
        <div aria-hidden='true' className='pointer-events-none fixed inset-0 z-0 overflow-hidden'>
          <div
            className='h-full w-full scale-105 bg-cover bg-center bg-no-repeat'
            style={{ backgroundImage: `url(${wallpaperUrl})` }}
          />
          <div
            className='absolute inset-0 transition-colors'
            style={{
              backgroundColor: darkMode
                ? `rgba(17, 17, 16, ${1 - wallpaperOpacity})`
                : `rgba(244, 243, 239, ${1 - wallpaperOpacity})`,
            }}
          />
        </div>
      )}

      <Toast toast={toast} onDismiss={dismissToast} />

      <div className='relative z-10 flex min-h-screen flex-col'>
        <Header
          siteName={configs['site.name'] || 'NaviHive'}
          darkMode={darkMode}
          onToggleTheme={toggleTheme}
          density={density}
          onToggleDensity={toggleDensity}
          viewMode={viewMode}
          isAuthenticated={isAuthenticated}
          isRefreshing={isRefreshing}
          sortMode={sortMode}
          onSaveGroupOrder={handleSaveGroupOrder}
          onCancelSort={handleCancelSort}
          onOpenLogin={() => setLoginOpen(true)}
          onOpenAddGroup={() => setGroupModal({ open: true, group: null })}
          onStartGroupSort={handleStartGroupSort}
          onOpenConfig={() => setConfigOpen(true)}
          onExportData={exportData}
          onOpenImport={() => setImportOpen(true)}
          onLogout={logout}
        />

        <main className='mx-auto w-full max-w-6xl flex-1 px-4 pt-7 pb-16 sm:px-6 sm:pt-9 lg:px-8'>
          {/* Spotlight 聚焦搜索与分类胶囊（分组整体排序时隐藏，站点就地排序时保留避免页面跳动） */}
          {sortMode !== 'group' && (
            <div className='mb-9 space-y-4'>
              {showSearchBox && (
                <SearchBox
                  groups={flatGroups}
                  sites={flatSites}
                  onInternalResultClick={handleSearchResultClick}
                  onOpenCommandPalette={() => setCommandPaletteOpen(true)}
                />
              )}

              {!initialLoading && groups.length > 1 && (
                <CategoryBar
                  groups={groups}
                  activeGroupId={activeGroupId}
                  onSelectGroup={setActiveGroupId}
                />
              )}
            </div>
          )}

          {/* 主内容区域 */}
          {initialLoading ? (
            <SkeletonGrid />
          ) : sortMode === 'group' ? (
            <Suspense
              fallback={
                <div className='py-12 text-center text-xs text-slate-400'>正在加载排序视图...</div>
              }
            >
              <GroupSortView groups={draftGroups} onChange={setDraftGroups} />
            </Suspense>
          ) : visibleGroups.length > 0 ? (
            <div className='space-y-10'>
              {visibleGroups.map((group) => (
                <GroupSection
                  key={group.id}
                  group={group}
                  viewMode={viewMode}
                  density={density}
                  isSortingThisGroup={sortMode === 'site' && sortingGroupId === group.id}
                  isDimmed={sortMode === 'site' && sortingGroupId !== group.id}
                  onAddSite={(gid) => setSiteModal({ open: true, site: null, groupId: gid })}
                  onEditSite={(site) => setSiteModal({ open: true, site, groupId: site.group_id })}
                  onEditGroup={(g) => setGroupModal({ open: true, group: g })}
                  onStartSiteSort={handleStartSiteSort}
                  onSaveSiteOrder={handleSaveSiteOrder}
                  onCancelSort={handleCancelSort}
                />
              ))}
            </div>
          ) : (
            <div className='bento-surface mx-auto mt-12 flex max-w-md flex-col items-center rounded-3xl px-6 py-12 text-center'>
              <div className='mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--bg-muted)] text-stone-600 dark:text-stone-400'>
                <Compass className='h-6 w-6' />
              </div>
              <h2 className='text-base font-semibold text-stone-900 dark:text-[#f2f0eb]'>
                还没有任何导航分组
              </h2>
              <p className='mt-1 text-xs text-stone-500 dark:text-[#a6a29a]'>
                {viewMode === 'edit'
                  ? '创建第一个分组，开始整理你的常用网站'
                  : '管理员尚未公开任何书签内容'}
              </p>
              {viewMode === 'edit' && (
                <button
                  type='button'
                  onClick={() => setGroupModal({ open: true, group: null })}
                  className='mt-5 inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-medium text-[#f4f3ef] shadow-xs transition hover:bg-stone-800 dark:bg-[#f2f0eb] dark:text-[#111110]'
                >
                  <Plus className='h-3.5 w-3.5' />
                  新增分组
                </button>
              )}
            </div>
          )}
        </main>

        {/* 克制底栏（满足 WCAG AA 对比度） */}
        <footer className='mx-auto w-full max-w-6xl px-4 py-6 text-center text-xs text-stone-600 sm:px-6 lg:px-8 dark:text-[#a6a29a]'>
          <span>Powered by Cloudflare Workers &amp; D1</span>
          <span className='mx-2 opacity-50'>·</span>
          <a
            href='https://github.com/zqq-nuli/Navihive'
            target='_blank'
            rel='noopener noreferrer'
            className='underline-offset-4 transition hover:text-stone-900 hover:underline dark:hover:text-[#f2f0eb]'
          >
            NaviHive
          </a>
        </footer>
      </div>

      {/* 居中 Spotlight 搜索面板（0ms 零延迟弹出） */}
      {showSearchBox && (
        <CommandPalette
          open={commandPaletteOpen}
          onClose={() => setCommandPaletteOpen(false)}
          groups={flatGroups}
          sites={flatSites}
          onInternalResultClick={handleSearchResultClick}
        />
      )}

      {/* 懒加载管理端弹窗（仅打开时才下载 chunk） */}
      <Suspense fallback={null}>
        {loginOpen && (
          <LoginModal open={loginOpen} onClose={() => setLoginOpen(false)} onLogin={login} />
        )}

        {groupModal.open && (
          <GroupModal
            open={groupModal.open}
            group={groupModal.group}
            onClose={() => setGroupModal({ open: false, group: null })}
            onCreate={createGroup}
            onUpdate={updateGroup}
            onDelete={deleteGroup}
          />
        )}

        {siteModal.open && (
          <SiteModal
            open={siteModal.open}
            site={siteModal.site}
            defaultGroupId={siteModal.groupId}
            groups={flatGroups}
            iconApi={configs['site.iconApi']}
            onClose={() => setSiteModal({ open: false, site: null, groupId: 0 })}
            onCreate={createSite}
            onUpdate={updateSite}
            onDelete={deleteSite}
          />
        )}

        {configOpen && (
          <ConfigModal
            open={configOpen}
            configs={configs}
            onClose={() => setConfigOpen(false)}
            onSave={saveConfigs}
          />
        )}

        {importOpen && (
          <ImportModal
            open={importOpen}
            onClose={() => setImportOpen(false)}
            onImport={importData}
            onSuccessToast={(msg) => showToast(msg, 'success')}
          />
        )}
      </Suspense>
    </div>
  );
}
