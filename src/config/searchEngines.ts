/**
 * 搜索引擎配置（图标默认走 Cloudflare 边缘缓存代理）
 */

export interface SearchEngine {
  key: string;
  name: string;
  template: string;
  domain: string;
  icon?: string;
}

export const SEARCH_ENGINES: SearchEngine[] = [
  {
    key: 'google',
    name: 'Google',
    domain: 'www.google.com',
    template: 'https://www.google.com/search?q={q}',
  },
  {
    key: 'baidu',
    name: '百度',
    domain: 'www.baidu.com',
    template: 'https://www.baidu.com/s?wd={q}',
  },
  {
    key: 'bing',
    name: 'Bing',
    domain: 'www.bing.com',
    template: 'https://www.bing.com/search?q={q}',
  },
  {
    key: 'duckduckgo',
    name: 'DuckDuckGo',
    domain: 'duckduckgo.com',
    template: 'https://duckduckgo.com/?q={q}',
  },
  {
    key: 'github',
    name: 'GitHub',
    domain: 'github.com',
    template: 'https://github.com/search?q={q}&type=repositories',
  },
  {
    key: 'bilibili',
    name: '哔哩哔哩',
    domain: 'www.bilibili.com',
    template: 'https://search.bilibili.com/all?keyword={q}',
  },
  {
    key: 'youtube',
    name: 'YouTube',
    domain: 'www.youtube.com',
    template: 'https://www.youtube.com/results?search_query={q}',
  },
  {
    key: 'zhihu',
    name: '知乎',
    domain: 'www.zhihu.com',
    template: 'https://www.zhihu.com/search?type=content&q={q}',
  },
];

export function getDefaultSearchEngine(): SearchEngine {
  return SEARCH_ENGINES[0]!;
}

export function getSearchEngineByKey(key: string): SearchEngine {
  return SEARCH_ENGINES.find((engine) => engine.key === key) || getDefaultSearchEngine();
}

export function buildSearchUrl(engine: SearchEngine, query: string): string {
  const encodedQuery = encodeURIComponent(query.trim());
  return engine.template.replace('{q}', encodedQuery);
}

export function isUrl(input: string): boolean {
  const trimmed = input.trim();
  const urlPattern = /^(https?:\/\/|www\.)/i;
  const domainPattern = /^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+(\/.*)?$/;
  return !trimmed.includes(' ') && (urlPattern.test(trimmed) || domainPattern.test(trimmed));
}

export function normalizeUrl(input: string): string {
  const trimmed = input.trim();
  if (!/^https?:\/\//i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}
