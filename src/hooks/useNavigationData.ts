import { useState, useEffect, useCallback, useRef } from 'react';
import { NavigationClient } from '../API/client';
import { MockNavigationClient } from '../API/mock';
import type { Group, Site, ExportData, ImportResult } from '../API/http';
import type { GroupWithSites } from '../types';
import { DEFAULT_CONFIGS, SWR_CACHE_KEY } from '../constants/defaults';

const isDevEnvironment = import.meta.env.DEV;
const useRealApi = import.meta.env.VITE_USE_REAL_API === 'true';

export const api =
  isDevEnvironment && !useRealApi
    ? new MockNavigationClient()
    : new NavigationClient(isDevEnvironment ? 'http://localhost:8788/api' : '/api');

interface CachedBootstrap {
  groups: GroupWithSites[];
  configs: Record<string, string>;
  savedAt: number;
}

function readSwrCache(): CachedBootstrap | null {
  try {
    const raw = localStorage.getItem(SWR_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedBootstrap;
    if (!Array.isArray(parsed.groups) || !parsed.configs) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeSwrCache(groups: GroupWithSites[], configs: Record<string, string>): void {
  try {
    const payload: CachedBootstrap = { groups, configs, savedAt: Date.now() };
    localStorage.setItem(SWR_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // 忽略配额或隐私模式错误
  }
}

function clearSwrCache(): void {
  try {
    localStorage.removeItem(SWR_CACHE_KEY);
  } catch {
    // ignore
  }
}

export type ViewMode = 'readonly' | 'edit';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  text: string;
}

export function useNavigationData() {
  const cached = useRef<CachedBootstrap | null>(readSwrCache());

  const [groups, setGroups] = useState<GroupWithSites[]>(() => cached.current?.groups ?? []);
  const [configs, setConfigs] = useState<Record<string, string>>(() => ({
    ...DEFAULT_CONFIGS,
    ...(cached.current?.configs ?? {}),
  }));
  // 有本地 SWR 缓存时直接秒开渲染，不阻塞首屏
  const [initialLoading, setInitialLoading] = useState<boolean>(() => !cached.current);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [authRequiredForRead, setAuthRequiredForRead] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<ViewMode>('readonly');
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((text: string, type: ToastMessage['type'] = 'info') => {
    setToast({ id: Date.now(), type, text });
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const loadBootstrap = useCallback(
    async (silent = false) => {
      try {
        if (silent) {
          setIsRefreshing(true);
        }
        const data = await api.getBootstrap();
        const mergedConfigs = { ...DEFAULT_CONFIGS, ...data.configs };

        setIsAuthenticated(data.authenticated);
        setAuthRequiredForRead(data.authRequiredForRead && !data.authenticated);
        setViewMode(data.authenticated ? 'edit' : 'readonly');
        setGroups(data.groups);
        setConfigs(mergedConfigs);

        // 仅缓存公开访客快照，避免私密书签残留在 localStorage
        if (!data.authenticated && !data.authRequiredForRead) {
          writeSwrCache(data.groups, data.configs);
        } else {
          clearSwrCache();
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : '加载数据失败';
        showToast(msg, 'error');
      } finally {
        setInitialLoading(false);
        setIsRefreshing(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    loadBootstrap(Boolean(cached.current));
  }, [loadBootstrap]);

  const login = useCallback(
    async (username: string, password: string, rememberMe: boolean) => {
      const res = await api.login(username, password, rememberMe);
      if (res?.success) {
        clearSwrCache();
        await loadBootstrap(true);
        showToast('已进入编辑模式', 'success');
        return { success: true };
      }
      return { success: false, message: res?.message || '用户名或密码错误' };
    },
    [loadBootstrap, showToast]
  );

  const logout = useCallback(async () => {
    await api.logout();
    clearSwrCache();
    await loadBootstrap(true);
    showToast('已退出登录，当前为访客模式', 'info');
  }, [loadBootstrap, showToast]);

  // 乐观更新 + 后端同步：分组 CRUD
  const createGroup = useCallback(
    async (input: Partial<Group>) => {
      const created = await api.createGroup({
        name: (input.name || '').trim(),
        order_num: input.order_num ?? groups.length,
        is_public: input.is_public ?? 1,
      });
      if (created?.id) {
        setGroups((prev) => [...prev, { ...created, id: created.id!, sites: [] }]);
      } else {
        await loadBootstrap(true);
      }
      showToast('分组已创建', 'success');
    },
    [groups.length, loadBootstrap, showToast]
  );

  const updateGroup = useCallback(
    async (updatedGroup: Group) => {
      if (!updatedGroup.id) return;
      const snapshot = groups;
      setGroups((prev) =>
        prev.map((g) => (g.id === updatedGroup.id ? { ...g, ...updatedGroup } : g))
      );
      try {
        await api.updateGroup(updatedGroup.id, updatedGroup);
        showToast('分组已更新', 'success');
      } catch (err) {
        setGroups(snapshot);
        showToast('更新分组失败: ' + (err as Error).message, 'error');
      }
    },
    [groups, showToast]
  );

  const deleteGroup = useCallback(
    async (groupId: number) => {
      const snapshot = groups;
      setGroups((prev) => prev.filter((g) => g.id !== groupId));
      try {
        await api.deleteGroup(groupId);
        showToast('分组已删除', 'success');
      } catch (err) {
        setGroups(snapshot);
        showToast('删除分组失败: ' + (err as Error).message, 'error');
      }
    },
    [groups, showToast]
  );

  // 乐观更新 + 后端同步：站点 CRUD
  const createSite = useCallback(
    async (input: Partial<Site>) => {
      const created = await api.createSite(input as Site);
      if (created?.id) {
        setGroups((prev) =>
          prev.map((g) => (g.id === created.group_id ? { ...g, sites: [...g.sites, created] } : g))
        );
      } else {
        await loadBootstrap(true);
      }
      showToast('站点已添加', 'success');
    },
    [loadBootstrap, showToast]
  );

  const updateSite = useCallback(
    async (updatedSite: Site) => {
      if (!updatedSite.id) return;
      const snapshot = groups;
      setGroups((prev) => {
        const withoutOld = prev.map((g) => ({
          ...g,
          sites: g.sites.filter((s) => s.id !== updatedSite.id),
        }));
        return withoutOld.map((g) => {
          if (g.id !== updatedSite.group_id) return g;
          const nextSites = [...g.sites, updatedSite].sort(
            (a, b) => (a.order_num ?? 0) - (b.order_num ?? 0)
          );
          return { ...g, sites: nextSites };
        });
      });

      try {
        await api.updateSite(updatedSite.id, updatedSite);
        showToast('站点已保存', 'success');
      } catch (err) {
        setGroups(snapshot);
        showToast('更新站点失败: ' + (err as Error).message, 'error');
      }
    },
    [groups, showToast]
  );

  const deleteSite = useCallback(
    async (siteId: number) => {
      const snapshot = groups;
      setGroups((prev) =>
        prev.map((g) => ({ ...g, sites: g.sites.filter((s) => s.id !== siteId) }))
      );
      try {
        await api.deleteSite(siteId);
        showToast('站点已删除', 'success');
      } catch (err) {
        setGroups(snapshot);
        showToast('删除站点失败: ' + (err as Error).message, 'error');
      }
    },
    [groups, showToast]
  );

  // 排序保存
  const saveGroupOrder = useCallback(
    async (orderedGroups: GroupWithSites[]) => {
      const snapshot = groups;
      const reindexed = orderedGroups.map((g, idx) => ({ ...g, order_num: idx }));
      setGroups(reindexed);
      try {
        const ok = await api.updateGroupOrder(
          reindexed.map((g) => ({ id: g.id, order_num: g.order_num }))
        );
        if (!ok) throw new Error('保存失败');
        showToast('分组顺序已保存', 'success');
      } catch (err) {
        setGroups(snapshot);
        showToast('保存分组顺序失败: ' + (err as Error).message, 'error');
      }
    },
    [groups, showToast]
  );

  const saveSiteOrder = useCallback(
    async (groupId: number, orderedSites: Site[]) => {
      const snapshot = groups;
      const reindexed = orderedSites.map((s, idx) => ({ ...s, order_num: idx }));
      setGroups((prev) => prev.map((g) => (g.id === groupId ? { ...g, sites: reindexed } : g)));
      try {
        const ok = await api.updateSiteOrder(
          reindexed.map((s) => ({ id: s.id as number, order_num: s.order_num }))
        );
        if (!ok) throw new Error('保存失败');
        showToast('站点顺序已保存', 'success');
      } catch (err) {
        setGroups(snapshot);
        showToast('保存站点顺序失败: ' + (err as Error).message, 'error');
      }
    },
    [groups, showToast]
  );

  // 批量保存网站配置（1 次请求）
  const saveConfigs = useCallback(
    async (nextConfigs: Record<string, string>) => {
      const diff: Record<string, string> = {};
      for (const [key, value] of Object.entries(nextConfigs)) {
        if (configs[key] !== value) {
          diff[key] = value;
        }
      }
      if (Object.keys(diff).length === 0) return;

      const snapshot = configs;
      setConfigs({ ...DEFAULT_CONFIGS, ...nextConfigs });
      try {
        await api.setConfigsBatch(diff);
        showToast('网站设置已保存', 'success');
      } catch (err) {
        setConfigs(snapshot);
        showToast('保存设置失败: ' + (err as Error).message, 'error');
      }
    },
    [configs, showToast]
  );

  // 导出与导入
  const exportData = useCallback(() => {
    const allSites: Site[] = groups.flatMap((g) => g.sites || []);
    const payload = {
      groups: groups.map((g) => ({
        id: g.id,
        name: g.name,
        order_num: g.order_num,
        is_public: g.is_public ?? 1,
      })),
      sites: allSites,
      configs,
      version: '1.0',
      exportDate: new Date().toISOString(),
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `导航站备份_${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('备份文件已导出', 'success');
  }, [groups, configs, showToast]);

  const importData = useCallback(
    async (data: ExportData): Promise<ImportResult> => {
      const result = await api.importData(data);
      if (result.success) {
        clearSwrCache();
        await loadBootstrap(true);
      }
      return result;
    },
    [loadBootstrap]
  );

  return {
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
  };
}
