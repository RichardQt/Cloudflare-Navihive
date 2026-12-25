import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Search,
  Globe,
  X,
  ChevronDown,
  Check,
  Folder,
  ArrowUpRight,
  CornerDownLeft,
} from 'lucide-react';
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
import { getDisplayHost } from '../utils/avatar';

interface SearchBoxProps {
  groups: Group[];
  sites: Site[];
  onInternalResultClick?: (result: SearchResultItem) => void;
  onOpenCommandPalette?: () => void;
}

type SearchMode = 'internal' | 'external';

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

function openExternalUrl(url: string) {
  const win = window.open(url, '_blank', 'noopener,noreferrer');
  if (!win) {
    // 兜底：若浏览器拦截 window.open，通过临时 <a> 触发打开
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
}

export default function SearchBox({
  groups,
  sites,
  onInternalResultClick,
  onOpenCommandPalette,
}: SearchBoxProps) {
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<SearchMode>('internal');
  const [selectedEngine, setSelectedEngine] = useState<SearchEngine>(() => {
    try {
      const saved = localStorage.getItem('selectedSearchEngine');
      return saved ? getSearchEngineByKey(saved) : getDefaultSearchEngine();
    } catch {
      return getDefaultSearchEngine();
    }
  });
  const [engineMenuOpen, setEngineMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const isMac = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
  }, []);

  const focusSearchInput = () => {
    const input = inputRef.current;
    if (!input) return;
    input.focus();
    input.select();
    setDropdownOpen(true);
  };

  // 0ms 实时本地过滤
  const results = useMemo(() => {
    if (mode !== 'internal' || !query.trim()) return [];
    return searchInternal(query, groups, sites).slice(0, 12);
  }, [mode, query, groups, sites]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, mode]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
        setEngineMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const executeExternalSearch = (rawQuery: string) => {
    const trimmed = rawQuery.trim();
    if (!trimmed) {
      inputRef.current?.focus();
      return;
    }
    const target = isUrl(trimmed) ? normalizeUrl(trimmed) : buildSearchUrl(selectedEngine, trimmed);
    openExternalUrl(target);
    setQuery('');
    setDropdownOpen(false);
  };

  const handleSelectResult = (item: SearchResultItem, openUrl = true) => {
    setDropdownOpen(false);
    setQuery('');
    if (openUrl && item.type === 'site' && item.url) {
      openExternalUrl(item.url);
    }
    onInternalResultClick?.(item);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) {
      inputRef.current?.focus();
      return;
    }

    if (mode === 'external') {
      executeExternalSearch(query);
      return;
    }

    if (results.length > 0) {
      const chosen = results[activeIndex] ?? results[0];
      if (chosen) {
        handleSelectResult(chosen, true);
        return;
      }
    }

    // 站内无匹配时，回车或点搜索按钮直接用选定搜索引擎或打开网址
    executeExternalSearch(query);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // 兼容中文输入法选词，组合输入期间不抢占 Enter
    if (e.nativeEvent.isComposing || e.keyCode === 229) {
      return;
    }

    if (e.key === 'Escape') {
      setDropdownOpen(false);
      setEngineMenuOpen(false);
      inputRef.current?.blur();
      return;
    }

    if (mode === 'internal' && results.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % results.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
        return;
      }
      if (e.key === 'Enter' && e.shiftKey) {
        e.preventDefault();
        executeExternalSearch(query);
      }
    }
  };

  const handleEngineSelect = (engine: SearchEngine) => {
    setSelectedEngine(engine);
    setEngineMenuOpen(false);
    try {
      localStorage.setItem('selectedSearchEngine', engine.key);
    } catch {
      // ignore
    }
    inputRef.current?.focus();
  };

  const showResultPanel = mode === 'internal' && dropdownOpen && query.trim().length > 0;

  return (
    <div ref={containerRef} className='relative mx-auto w-full max-w-2xl'>
      <form
        onSubmit={handleFormSubmit}
        role='search'
        className='bento-surface flex h-12 items-center gap-2 rounded-2xl px-2 pr-2 transition-all focus-within:border-[var(--accent)]/75 focus-within:ring-4 focus-within:ring-[var(--accent-ring)] sm:h-[52px] sm:px-2.5 sm:pr-2.5'
      >
        {/* 站内 / 网页 紧凑切换 */}
        <div className='flex shrink-0 items-center rounded-xl bg-[var(--bg-muted)] p-0.5'>
          <button
            type='button'
            onClick={() => {
              setMode('internal');
              setEngineMenuOpen(false);
              setDropdownOpen(true);
              inputRef.current?.focus();
            }}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium transition sm:px-2.5 ${
              mode === 'internal'
                ? 'bg-[var(--bg-surface)] text-stone-900 shadow-2xs dark:bg-[#2d2b27] dark:text-[#f2f0eb]'
                : 'text-stone-600 hover:text-stone-900 dark:text-stone-300 dark:hover:text-[#f2f0eb]'
            }`}
          >
            <Search className='h-3.5 w-3.5' />
            <span>站内</span>
          </button>
          <button
            type='button'
            onClick={() => {
              setMode('external');
              setDropdownOpen(false);
              inputRef.current?.focus();
            }}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium transition sm:px-2.5 ${
              mode === 'external'
                ? 'bg-[var(--bg-surface)] text-stone-900 shadow-2xs dark:bg-[#2d2b27] dark:text-[#f2f0eb]'
                : 'text-stone-600 hover:text-stone-900 dark:text-stone-300 dark:hover:text-[#f2f0eb]'
            }`}
          >
            <Globe className='h-3.5 w-3.5' />
            <span>网页</span>
          </button>
        </div>

        {/* 站外搜索引擎选择器 */}
        {mode === 'external' && (
          <div className='relative shrink-0'>
            <button
              type='button'
              onClick={() => setEngineMenuOpen((v) => !v)}
              className='inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-200/60 dark:text-stone-200 dark:hover:bg-white/8'
            >
              <img
                src={`/api/favicon?domain=${encodeURIComponent(selectedEngine.domain)}`}
                alt=''
                className='h-4 w-4 rounded-xs object-contain'
                loading='lazy'
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
              />
              <span className='hidden sm:inline'>{selectedEngine.name}</span>
              <ChevronDown className='h-3 w-3 text-stone-400' />
            </button>

            {engineMenuOpen && (
              <div className='animate-fade-in absolute top-full left-0 z-40 mt-2 w-44 overflow-hidden rounded-xl border border-stone-200/90 bg-[#fcfbf9] p-1 shadow-xl shadow-stone-900/12 dark:border-white/10 dark:bg-[#1c1b19] dark:shadow-black/55'>
                {SEARCH_ENGINES.map((engine) => (
                  <button
                    key={engine.key}
                    type='button'
                    onClick={() => handleEngineSelect(engine)}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition ${
                      engine.key === selectedEngine.key
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'text-stone-700 hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-white/8'
                    }`}
                  >
                    <span className='flex items-center gap-2'>
                      <img
                        src={`/api/favicon?domain=${encodeURIComponent(engine.domain)}`}
                        alt=''
                        className='h-4 w-4 rounded-xs object-contain'
                        loading='lazy'
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = 'none';
                        }}
                      />
                      {engine.name}
                    </span>
                    {engine.key === selectedEngine.key && <Check className='h-3.5 w-3.5' />}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 输入框 */}
        <input
          ref={inputRef}
          type='search'
          enterKeyHint='search'
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setDropdownOpen(true);
          }}
          onFocus={() => setDropdownOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={
            mode === 'internal'
              ? '搜索站点、分组或备注...'
              : `${selectedEngine.name} 搜索或输入网址...`
          }
          autoComplete='off'
          aria-label='搜索框'
          className='h-full min-w-0 flex-1 bg-transparent text-sm text-stone-900 outline-none placeholder:text-stone-500 [&::-webkit-search-cancel-button]:hidden dark:text-[#f2f0eb] dark:placeholder:text-[#9c978e]'
        />

        {/* 清空按钮 */}
        {query && (
          <button
            type='button'
            onClick={() => {
              setQuery('');
              setDropdownOpen(false);
              inputRef.current?.focus();
            }}
            aria-label='清空搜索'
            className='shrink-0 rounded-lg p-1.5 text-stone-500 transition hover:bg-stone-200/60 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-white/8 dark:hover:text-stone-200'
          >
            <X className='h-4 w-4' />
          </button>
        )}

        {/* 右侧主操作 */}
        {mode === 'external' || query.trim() ? (
          <button
            type='submit'
            aria-label='执行搜索'
            className='inline-flex h-8 shrink-0 items-center gap-1 rounded-xl bg-stone-900 px-3 text-xs font-medium text-[#f4f3ef] shadow-2xs transition hover:bg-stone-800 dark:bg-[#f2f0eb] dark:text-[#111110] dark:hover:bg-stone-200'
          >
            <Search className='h-3.5 w-3.5' />
            <span className='hidden sm:inline'>搜索</span>
          </button>
        ) : (
          <button
            type='button'
            onClick={() => (onOpenCommandPalette ? onOpenCommandPalette() : focusSearchInput())}
            title={`按 /、Alt+K 或 ${isMac ? '⌘K' : 'Ctrl+K'} 打开居中搜索面板`}
            aria-label={`打开 Spotlight 搜索面板（快捷键 /、Alt+K 或 ${isMac ? 'Command+K' : 'Ctrl+K'}）`}
            className='mr-1 hidden shrink-0 items-center gap-1 rounded-lg border border-stone-300/80 bg-[var(--bg-muted)] px-2 py-0.5 font-mono text-[11px] font-medium text-stone-600 transition hover:border-stone-400 hover:text-stone-900 sm:inline-flex dark:border-white/12 dark:bg-white/[0.06] dark:text-stone-300 dark:hover:border-white/25 dark:hover:text-[#f2f0eb]'
          >
            <span>/</span>
            <span className='opacity-40'>·</span>
            <span>{isMac ? '⌘K' : 'Alt K'}</span>
          </button>
        )}
      </form>

      {/* 站内实时搜索结果面板 */}
      {showResultPanel && (
        <div className='animate-fade-in absolute right-0 left-0 z-40 mt-2 overflow-hidden rounded-2xl border border-stone-200/90 bg-[#fcfbf9]/96 shadow-2xl shadow-stone-900/12 backdrop-blur-xl dark:border-white/10 dark:bg-[#191917]/96 dark:shadow-black/60'>
          {results.length > 0 ? (
            <>
              <ul className='max-h-80 overflow-y-auto p-1.5'>
                {results.map((item, idx) => {
                  const isActive = idx === activeIndex;
                  const rowClass = `flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                    isActive
                      ? 'bg-stone-200/65 dark:bg-white/[0.08]'
                      : 'hover:bg-stone-100/80 dark:hover:bg-white/[0.04]'
                  }`;
                  const inner = (
                    <>
                      <div className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#efede7] text-stone-600 dark:bg-white/[0.07] dark:text-stone-300'>
                        {item.type === 'group' ? (
                          <Folder className='h-4 w-4' />
                        ) : (
                          <Globe className='h-4 w-4' />
                        )}
                      </div>
                      <div className='min-w-0 flex-1'>
                        <div className='flex items-center gap-2'>
                          <span className='truncate text-sm font-medium text-stone-900 dark:text-[#f2f0eb]'>
                            <HighlightText text={item.name} query={query} />
                          </span>
                          {item.type === 'site' && item.groupName && (
                            <span className='shrink-0 rounded-md bg-stone-200/75 px-1.5 py-0.5 text-[10px] font-medium text-stone-600 dark:bg-white/10 dark:text-stone-300'>
                              {item.groupName}
                            </span>
                          )}
                          {item.type === 'group' && (
                            <span className='shrink-0 rounded-md bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--accent)]'>
                              分组
                            </span>
                          )}
                        </div>
                        {(item.description || item.url) && (
                          <p className='mt-0.5 truncate text-xs text-stone-500 dark:text-[#a6a29a]'>
                            <HighlightText
                              text={item.description || getDisplayHost(item.url || '')}
                              query={query}
                            />
                          </p>
                        )}
                      </div>
                      <ArrowUpRight className='h-3.5 w-3.5 shrink-0 text-stone-400' />
                    </>
                  );

                  return (
                    <li key={`${item.type}-${item.id}`}>
                      {item.type === 'site' && item.url ? (
                        <a
                          href={item.url}
                          target='_blank'
                          rel='noopener noreferrer'
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => handleSelectResult(item, false)}
                          className={rowClass}
                        >
                          {inner}
                        </a>
                      ) : (
                        <button
                          type='button'
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => handleSelectResult(item, false)}
                          className={rowClass}
                        >
                          {inner}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
              <div className='flex items-center justify-between border-t border-stone-200/70 px-3.5 py-2 text-[11px] text-stone-500 dark:border-white/8 dark:text-stone-400'>
                <span>找到 {results.length} 个匹配结果</span>
                <span className='hidden items-center gap-2 sm:inline-flex'>
                  <span>↑↓ 切换</span>
                  <span className='inline-flex items-center gap-0.5'>
                    <CornerDownLeft className='h-3 w-3' /> 打开
                  </span>
                </span>
              </div>
            </>
          ) : (
            <div className='p-2'>
              <button
                type='button'
                onClick={() => executeExternalSearch(query)}
                className='flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-stone-700 transition hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-white/8'
              >
                <span className='flex min-w-0 items-center gap-2.5'>
                  <Globe className='h-4 w-4 shrink-0 text-[var(--accent)]' />
                  <span className='truncate'>
                    {isUrl(query)
                      ? `直接访问 ${normalizeUrl(query)}`
                      : `站内未找到，使用 ${selectedEngine.name} 搜索「${query.trim()}」`}
                  </span>
                </span>
                <CornerDownLeft className='h-3.5 w-3.5 shrink-0 text-stone-400' />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
