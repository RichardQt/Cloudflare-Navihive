import { getCorsHeaders } from '../utils/cors';

const DOMAIN_REGEX = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i;
const PRIVATE_PATTERNS = [
  /^localhost$/i,
  /\.local$/i,
  /\.internal$/i,
  /^10\./,
  /^127\./,
  /^169\.254\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2[0-9]|3[01])\./,
];

function isSafePublicDomain(domain: string): boolean {
  if (!domain || domain.length > 253) return false;
  if (!DOMAIN_REGEX.test(domain)) return false;
  return !PRIVATE_PATTERNS.some((p) => p.test(domain));
}

async function fetchWithTimeout(url: string, timeoutMs = 3500): Promise<Response | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'NaviHive-Favicon-Proxy/2.0',
        Accept: 'image/*,*/*;q=0.8',
      },
      redirect: 'follow',
    });
    if (!res.ok) return null;
    const contentType = res.headers.get('Content-Type') || '';
    const isImage =
      contentType.startsWith('image/') ||
      contentType.includes('icon') ||
      contentType.includes('octet-stream');
    if (!isImage) return null;

    const buf = await res.arrayBuffer();
    if (buf.byteLength === 0 || buf.byteLength > 512 * 1024) return null;

    return new Response(buf, {
      status: 200,
      headers: {
        'Content-Type': contentType.startsWith('image/') ? contentType : 'image/png',
      },
    });
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Cloudflare 边缘缓存 Favicon 代理: GET /api/favicon?domain=github.com
 * - 严格校验公网域名防 SSRF
 * - 命中 Cloudflare Edge Cache 后 0ms 边缘直出，TTL 7 天
 */
export async function handleFaviconProxy(
  request: Request,
  ctx?: ExecutionContext
): Promise<Response> {
  const url = new URL(request.url);
  const rawDomain = (url.searchParams.get('domain') || '').trim().toLowerCase();
  const cors = getCorsHeaders(request);

  if (!isSafePublicDomain(rawDomain)) {
    return new Response(null, { status: 400, headers: cors });
  }

  let cache: Cache | null = null;
  try {
    if (typeof caches !== 'undefined' && 'default' in caches) {
      cache = (caches as unknown as { default: Cache }).default;
    }
  } catch {
    cache = null;
  }

  const cacheKey = new Request(`${url.origin}/api/favicon?domain=${encodeURIComponent(rawDomain)}`, {
    method: 'GET',
  });

  if (cache) {
    const cached = await cache.match(cacheKey);
    if (cached) {
      const headers = new Headers(cached.headers);
      for (const [k, v] of Object.entries(cors)) headers.set(k, v);
      headers.set('X-Cache', 'HIT');
      return new Response(cached.body, { status: cached.status, headers });
    }
  }

  const sources = [
    `https://www.google.com/s2/favicons?domain=${encodeURIComponent(rawDomain)}&sz=64`,
    `https://icons.duckduckgo.com/ip3/${encodeURIComponent(rawDomain)}.ico`,
    `https://${rawDomain}/favicon.ico`,
  ];

  let iconRes: Response | null = null;
  for (const src of sources) {
    iconRes = await fetchWithTimeout(src, 3000);
    if (iconRes) break;
  }

  if (!iconRes) {
    const notFound = new Response(null, {
      status: 404,
      headers: {
        ...cors,
        'Cache-Control': 'public, max-age=3600, s-maxage=3600',
      },
    });
    if (cache && ctx) {
      ctx.waitUntil(cache.put(cacheKey, notFound.clone()).catch(() => undefined));
    }
    return notFound;
  }

  const finalHeaders = new Headers(iconRes.headers);
  for (const [k, v] of Object.entries(cors)) finalHeaders.set(k, v);
  finalHeaders.set(
    'Cache-Control',
    'public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000'
  );
  finalHeaders.set('X-Cache', 'MISS');

  const finalResponse = new Response(iconRes.body, {
    status: 200,
    headers: finalHeaders,
  });

  if (cache) {
    const putPromise = cache.put(cacheKey, finalResponse.clone()).catch(() => undefined);
    if (ctx) ctx.waitUntil(putPromise);
  }

  return finalResponse;
}
