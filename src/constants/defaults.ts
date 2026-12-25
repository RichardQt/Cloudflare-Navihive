import { extractDomain } from '../utils/url';

export const DEFAULT_ICON_API = '/api/favicon?domain={domain}';

export const DEFAULT_CONFIGS: Record<string, string> = {
  'site.title': 'NaviHive 导航站',
  'site.name': 'NaviHive',
  'site.customCss': '',
  'site.backgroundImage': '',
  'site.backgroundOpacity': '0.25',
  'site.iconApi': DEFAULT_ICON_API,
  'site.searchBoxEnabled': 'true',
  'site.searchBoxGuestEnabled': 'true',
};

export const SWR_CACHE_KEY = 'navihive_bootstrap_swr_v2';

export type DensityMode = 'comfortable' | 'compact';

export function buildFaviconProxyUrl(urlOrDomain: string): string | null {
  const domain = extractDomain(urlOrDomain);
  if (!domain) return null;
  return `/api/favicon?domain=${encodeURIComponent(domain)}`;
}

export function buildAutoIconUrl(siteUrl: string, iconApi?: string): string | null {
  const domain = extractDomain(siteUrl);
  if (!domain) return null;
  const template = (iconApi || DEFAULT_ICON_API).trim();
  return template.replace('{domain}', encodeURIComponent(domain));
}
