import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Search, Globe, X, Folder, ArrowUpRight, CornerDownLeft, Compass } from 'lucide-react';
import type { Group, Site } from '../API/http';
import {
  SEARCH_ENGINES,
  getDefaultSearchEngine,
  getSearchEngineByKey,
  buildSearchUrl,
  isUrl,
  normalizeUrl,
  type SearchEngine,
} from '../config/searchEngines';
import { searchInternal, type SearchResultItem } from '../utils/search';
import { buildFaviconProxyUrl } from '../constants/defaults';
import { getDisplayHost, getMonogramStyle } from '../utils/avatar';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  groups: Group[];
  sites: Site[];
  onInternalResultClick?: (result: SearchResultItem) => void;
}

type PaletteMode = 'internal' | 'external';

interface PaletteActionItem {
  key: string;
  kind: 'site' | 'group' | 'external';
  title: string;
  subtitle?: string;
  badge?: string;
  url?: string;
  iconUrl?: string;
  rawResult?: SearchResultItem;
}

function openExternalUrl(url: string) {
  const win = window.open(url, '_blank', 'noopener,noreferrer');
  if (!win) {
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
}

function HighlightText({ text, query }: { text: string; query: string }) {
  if (!text || !query.trim()) return <>{text}</>;
  const q = query.trim();
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <mark className='rounded bg-[var(--accent-soft)] px-0.5 text-[var(--accent)]'>
        {text.slice(idx, idx + q.length)}
      </mark>
      {text.slice(idx + q.length)}
    </>
  );
}

function SiteTinyIcon({ name, url, icon }: { name: string; url: string; icon?: string }) {
  const proxyUrl = useMemo(() => buildFaviconProxyUrl(url), [url]);
  const primary = icon?.trim() || proxyUrl || '';
  const [stage, setStage] = useState<'primary' | 'proxy' | 'fallback'>(() =>
    primary ? 'primary' : 'fallback'
  );

  useEffect(() => {
    setStage(primary ? 'primary' : 'fallback');
  }, [primary]);

  const src =
    stage === 'primary'
      ? primary
      : stage === 'proxy' && proxyUrl && proxyUrl !== primary
        ? proxyUrl
        : null;

  const monogram = useMemo(() => getMonogramStyle(name || url), [name, url]);

  if (src) {
    return (
      <img
        src={src}
        alt=''
        loading='lazy'
        decoding='async'
        onError={() => {
          if (stage === 'primary' && proxyUrl && proxyUrl !== primary) {
            setStage('proxy');
          } else {
            setStage('fallback');
          }
        }}
        className='h-4.5 w-4.5 rounded-xs object-contain'
      />
    );
  }

  return (
    <span
      className={`flex h-full w-full items-center justify-center text-xs font-semibold ${monogram.bg} ${monogram.text}`}
    >
      {(name || '?').charAt(0).toUpperCase()}
    </span>
  );
}

export default function CommandPalette({
  open,
  onClose,
  groups,
  sites,
  onInternalResultClick,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<PaletteMode>('internal');
  const [selectedEngine, setSelectedEngine] = useState<SearchEngine>(() => {
    try {
      const saved = localStorage.getItem('selectedSearchEngine');
      return saved ? getSearchEngineByKey(saved) : getDefaultSearchEngine();
    } catch {
      return getDefaultSearchEngine();
    }
  });
  const [activeIndex, setActiveIndex] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  // 打开时同步聚焦并锁定背景滚动
  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    document.body.style.overflow = 'hidden';
    inputRef.current?.focus();
    const raf = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => {
      cancelAnimationFrame(raf);
      document.body.style.overflow = '';
    };
  }, [open]);

  // 同步外部保存的默认搜索引擎
  useEffect(() => {
    if (!open) return;
    try {
      const saved = localStorage.getItem('selectedSearchEngine');
      if (saved) setSelectedEngine(getSearchEngineByKey(saved));
    } catch {
      // ignore
    }
  }, [open]);

  const groupsMap = useMemo(() => {
    const map = new Map<number, Group>();
    for (const g of groups) {
      if (g.id !== undefined) map.set(g.id, g);
    }
    return map;
  }, [groups]);

  const sitesMap = useMemo(() => {
    const map = new Map<number, Site>();
    for (const s of sites) {
      if (s.id !== undefined) map.set(s.id, s);
    }
    return map;
  }, [sites]);

  // 构造统一的键盘可导航结果列表
  const items = useMemo<PaletteActionItem[]>(() => {
    const trimmed = query.trim();

    if (mode === 'external') {
      if (!trimmed) return [];
      const targetUrl = isUrl(trimmed)
        ? normalizeUrl(trimmed)
        : buildSearchUrl(selectedEngine, trimmed);
      return [
        {
          key: `external-primary`,
          kind: 'external',
          title: isUrl(trimmed)
            ? `直接访问 ${normalizeUrl(trimmed)}`
            : `使用 ${selectedEngine.name} 搜索「${trimmed}」`,
          subtitle: isUrl(trimmed) ? '在新标签页打开网址' : selectedEngine.domain,
          badge: isUrl(trimmed) ? '直达' : selectedEngine.name,
          url: targetUrl,
        },
      ];
    }

    // 站内模式：空输入时提供常用书签与分组快速直达，避免空白冷屏
    if (!trimmed) {
      const quickSites: PaletteActionItem[] = sites.slice(0, 6).map((site) => ({
        key: `quick-site-${site.id}`,
        kind: 'site',
        title: site.name,
        subtitle: site.description?.trim() || getDisplayHost(site.url),
        badge: groupsMap.get(site.group_id)?.name,
        url: site.url,
        iconUrl: site.icon,
        rawResult: {
          type: 'site',
          id: site.id!,
          groupId: site.group_id,
          groupName: groupsMap.get(site.group_id)?.name,
          name: site.name,
          url: site.url,
          description: site.description,
          notes: site.notes,
          matchedFields: [],
        },
      }));

      const quickGroups: PaletteActionItem[] = groups.slice(0, 4).map((group) => ({
        key: `quick-group-${group.id}`,
        kind: 'group',
        title: group.name,
        subtitle: '定位到此分组',
        badge: '分组',
        rawResult: {
          type: 'group',
          id: group.id!,
          name: group.name,
          matchedFields: [],
        },
      }));

      return [...quickSites, ...quickGroups];
    }

    // 站内实时搜索结果
    const matched = searchInternal(trimmed, groups, sites).slice(0, 10);
    const list: PaletteActionItem[] = matched.map((r) => {
      if (r.type === 'site') {
        const siteObj = sitesMap.get(r.id);
        return {
          key: `site-${r.id}`,
          kind: 'site',
          title: r.name,
          subtitle: r.description?.trim() || getDisplayHost(r.url || ''),
          badge: r.groupName,
          url: r.url,
          iconUrl: siteObj?.icon,
          rawResult: r,
        };
      }
      return {
        key: `group-${r.id}`,
        kind: 'group',
        title: r.name,
        subtitle: '定位到此分组',
        badge: '分组',
        rawResult: r,
      };
    });

    // 追加网页搜索兜底项，方便一键外搜
    const fallbackUrl = isUrl(trimmed)
      ? normalizeUrl(trimmed)
      : buildSearchUrl(selectedEngine, trimmed);
    list.push({
      key: 'fallback-external',
      kind: 'external',
      title: isUrl(trimmed)
        ? `直接访问 ${normalizeUrl(trimmed)}`
        : `使用 ${selectedEngine.name} 搜索「${trimmed}」`,
      subtitle: list.length === 0 ? '站内未找到匹配项' : '网页搜索',
      badge: isUrl(trimmed) ? '网址' : selectedEngine.name,
      url: fallbackUrl,
    });

    return list;
  }, [mode, query, groups, sites, groupsMap, sitesMap, selectedEngine]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, mode, selectedEngine]);

  // 键盘上下键时自动将当前高亮项滚入视区
  useEffect(() => {
    if (!open || !listRef.current) return;
    const activeEl = listRef.current.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`);
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open]);

  // 弹窗打开期间在 window 级统一响应键盘导航，点击模式按钮后也不丢上下键/Tab/Esc
  useEffect(() => {
    if (!open) return;

    const onModalKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing || e.keyCode === 229) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === 'Tab') {
        e.preventDefault();
        setMode((prev) => (prev === 'internal' ? 'external' : 'internal'));
        inputRef.current?.focus();
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (items.length > 0) {
          setActiveIndex((prev) => (prev + 1) % items.length);
        }
        return;
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (items.length > 0) {
          setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
        }
      }
    };

    window.addEventListener('keydown', onModalKeyDown);
    return () => window.removeEventListener('keydown', onModalKeyDown);
  }, [open, items.length, onClose]);

  if (!open) return null;

  const handleEngineSelect = (engine: SearchEngine) => {
    setSelectedEngine(engine);
    try {
      localStorage.setItem('selectedSearchEngine', engine.key);
    } catch {
      // ignore
    }
    inputRef.current?.focus();
  };

  const executeItem = (item: PaletteActionItem, openViaJs = true) => {
    onClose();
    if (item.kind === 'external' && item.url) {
      if (openViaJs) openExternalUrl(item.url);
      return;
    }
    if (item.kind === 'site' && item.url) {
      if (openViaJs) openExternalUrl(item.url);
      if (item.rawResult) onInternalResultClick?.(item.rawResult);
      return;
    }
    if (item.kind === 'group' && item.rawResult) {
      onInternalResultClick?.(item.rawResult);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;

    if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = items[activeIndex] ?? items[0];
      if (chosen) {
        executeItem(chosen, true);
      } else if (query.trim()) {
        const target = isUrl(query) ? normalizeUrl(query) : buildSearchUrl(selectedEngine, query);
        onClose();
        openExternalUrl(target);
      }
    }
  };

  return (
    <div
      className='fixed inset-0 z-50 flex items-start justify-center px-4 pt-[10vh] sm:pt-[14vh]'
      role='dialog'
      aria-modal='true'
      aria-label='快速搜索命令面板'
      data-navihive-modal='true'
      data-command-palette='true'
    >
      {/* 背景遮罩 */}
      <div
        className='fixed inset-0 bg-stone-950/45 backdrop-blur-xs transition-opacity'
        onClick={onClose}
      />

      {/* 居中 Spotlight 面板 */}
      <div className='animate-fade-in relative z-10 flex w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-stone-200/90 bg-[#fcfbf9]/98 shadow-2xl shadow-stone-950/20 backdrop-blur-xl dark:border-white/12 dark:bg-[#171715]/98 dark:shadow-[0_24px_64px_-12px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,252,245,0.05)]'>
        {/* 顶部输入栏 */}
        <div className='flex items-center gap-3 border-b border-stone-200/80 px-4 py-3.5 dark:border-white/8'>
          <Search className='h-4.5 w-4.5 shrink-0 text-[var(--accent)]' />
          <input
            ref={inputRef}
            type='search'
            enterKeyHint='search'
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              mode === 'internal'
                ? '搜索站点名称、链接、分组或备注...'
                : `使用 ${selectedEngine.name} 搜索，或直接输入网址...`
            }
            autoComplete='off'
            aria-label='Spotlight 搜索输入框'
            className='min-w-0 flex-1 bg-transparent text-[15px] text-stone-900 outline-none placeholder:text-stone-500 [&::-webkit-search-cancel-button]:hidden dark:text-[#f2f0eb] dark:placeholder:text-[#9c978e]'
          />
          {query && (
            <button
              type='button'
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label='清空输入'
              className='rounded-lg p-1 text-stone-500 transition hover:bg-stone-200/70 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-white/8 dark:hover:text-stone-200'
            >
              <X className='h-4 w-4' />
            </button>
          )}
          <button
            type='button'
            onClick={onClose}
            className='rounded-lg border border-stone-300/80 bg-[var(--bg-muted)] px-2 py-0.5 font-mono text-[11px] font-medium text-stone-600 transition hover:bg-stone-200/90 dark:border-white/12 dark:bg-white/[0.06] dark:text-stone-300 dark:hover:bg-white/12'
          >
            ESC
          </button>
        </div>

        {/* 模式切换与搜索引擎条 */}
        <div className='flex flex-wrap items-center justify-between gap-2 border-b border-stone-200/60 bg-[#f4f2ec]/80 px-4 py-2 dark:border-white/6 dark:bg-white/[0.02]'>
          <div className='flex items-center gap-1 rounded-lg bg-stone-200/80 p-0.5 dark:bg-white/[0.06]'>
            <button
              type='button'
              onClick={() => {
                setMode('internal');
                inputRef.current?.focus();
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                mode === 'internal'
                  ? 'bg-[#fcfbf9] text-stone-900 shadow-2xs dark:bg-[#2c2a26] dark:text-[#f2f0eb]'
                  : 'text-stone-600 hover:text-stone-900 dark:text-stone-300 dark:hover:text-[#f2f0eb]'
              }`}
            >
              <Compass className='h-3.5 w-3.5' />
              站内书签
            </button>
            <button
              type='button'
              onClick={() => {
                setMode('external');
                inputRef.current?.focus();
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                mode === 'external'
                  ? 'bg-[#fcfbf9] text-stone-900 shadow-2xs dark:bg-[#2c2a26] dark:text-[#f2f0eb]'
                  : 'text-stone-600 hover:text-stone-900 dark:text-stone-300 dark:hover:text-[#f2f0eb]'
              }`}
            >
              <Globe className='h-3.5 w-3.5' />
              网页搜索
            </button>
          </div>

          {mode === 'external' && (
            <div className='no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto'>
              {SEARCH_ENGINES.map((engine) => {
                const active = engine.key === selectedEngine.key;
                return (
                  <button
                    key={engine.key}
                    type='button'
                    onClick={() => handleEngineSelect(engine)}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition ${
                      active
                        ? 'bg-stone-900 text-[#f4f3ef] shadow-2xs dark:bg-[#f2f0eb] dark:text-[#111110]'
                        : 'text-stone-600 hover:bg-stone-200/75 dark:text-stone-300 dark:hover:bg-white/8'
                    }`}
                  >
                    <span>{engine.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 结果列表区 */}
        <div className='max-h-[52vh] overflow-y-auto p-2'>
          {!query.trim() && mode === 'internal' && items.length > 0 && (
            <div className='px-2.5 pt-1 pb-1.5 text-[11px] font-medium text-stone-500 dark:text-[#a6a29a]'>
              快速直达
            </div>
          )}

          {items.length > 0 ? (
            <ul ref={listRef} role='listbox' className='space-y-0.5'>
              {items.map((item, idx) => {
                const isActive = idx === activeIndex;
                const rowCls = `flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                  isActive
                    ? 'bg-stone-200/70 dark:bg-white/[0.08]'
                    : 'hover:bg-stone-100/80 dark:hover:bg-white/[0.04]'
                }`;

                const inner = (
                  <>
                    <div className='flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-stone-900/[0.07] bg-[#f1efe9] text-stone-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-stone-300'>
                      {item.kind === 'site' && item.url ? (
                        <SiteTinyIcon name={item.title} url={item.url} icon={item.iconUrl} />
                      ) : item.kind === 'group' ? (
                        <Folder className='h-4 w-4' />
                      ) : (
                        <Globe className='h-4 w-4 text-[var(--accent)]' />
                      )}
                    </div>

                    <div className='min-w-0 flex-1'>
                      <div className='flex items-center gap-2'>
                        <span className='truncate text-sm font-medium text-stone-900 dark:text-[#f2f0eb]'>
                          <HighlightText text={item.title} query={query} />
                        </span>
                        {item.badge && (
                          <span
                            className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-medium ${
                              item.kind === 'group'
                                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                                : 'bg-stone-200/75 text-stone-600 dark:bg-white/10 dark:text-stone-300'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </div>
                      {item.subtitle && (
                        <p className='mt-0.5 truncate text-xs text-stone-500 dark:text-[#a6a29a]'>
                          <HighlightText text={item.subtitle} query={query} />
                        </p>
                      )}
                    </div>

                    <span
                      className={`inline-flex shrink-0 items-center gap-1 text-[11px] font-medium transition-opacity ${
                        isActive ? 'text-stone-700 opacity-100 dark:text-stone-300' : 'opacity-0'
                      }`}
                    >
                      {item.kind === 'group' ? (
                        <>
                          <CornerDownLeft className='h-3 w-3' />
                          <span>定位</span>
                        </>
                      ) : (
                        <>
                          <ArrowUpRight className='h-3.5 w-3.5' />
                          <span>打开</span>
                        </>
                      )}
                    </span>
                  </>
                );

                return (
                  <li key={item.key} role='option' aria-selected={isActive} data-index={idx}>
                    {(item.kind === 'site' || item.kind === 'external') && item.url ? (
                      <a
                        href={item.url}
                        target='_blank'
                        rel='noopener noreferrer'
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => executeItem(item, false)}
                        className={rowCls}
                      >
                        {inner}
                      </a>
                    ) : (
                      <button
                        type='button'
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => executeItem(item, false)}
                        className={rowCls}
                      >
                        {inner}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className='px-4 py-8 text-center text-xs text-stone-500 dark:text-stone-400'>
              {mode === 'external'
                ? `输入关键词按回车，使用 ${selectedEngine.name} 搜索或直接打开网址`
                : '输入关键词开始搜索书签或分组'}
            </div>
          )}
        </div>

        {/* 底部键盘操作指引 */}
        <div className='flex items-center justify-between gap-2 border-t border-stone-200/60 bg-[#f4f2ec]/80 px-4 py-2 text-[11px] text-stone-600 dark:border-white/6 dark:bg-white/[0.02] dark:text-[#a6a29a]'>
          <div className='flex flex-wrap items-center gap-3'>
            <span className='inline-flex items-center gap-1'>
              <kbd className='rounded border border-stone-300/90 bg-[#fcfbf9] px-1 py-0.5 font-mono text-[10px] dark:border-white/15 dark:bg-white/[0.06]'>
                ↑↓
              </kbd>
              选择
            </span>
            <span className='inline-flex items-center gap-1'>
              <kbd className='rounded border border-stone-300/90 bg-[#fcfbf9] px-1 py-0.5 font-mono text-[10px] dark:border-white/15 dark:bg-white/[0.06]'>
                ↵
              </kbd>
              打开
            </span>
            <span className='hidden items-center gap-1 sm:inline-flex'>
              <kbd className='rounded border border-stone-300/90 bg-[#fcfbf9] px-1 py-0.5 font-mono text-[10px] dark:border-white/15 dark:bg-white/[0.06]'>
                Tab
              </kbd>
              切换站内 / 网页
            </span>
          </div>
          {items.length > 0 && <span className='tabular-nums'>{items.length} 项</span>}
        </div>
      </div>
    </div>
  );
}
