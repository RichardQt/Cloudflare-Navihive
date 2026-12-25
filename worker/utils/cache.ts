import { getCorsHeaders } from './cors';

const PUBLIC_CACHE_PATHS = [
  '/api/bootstrap',
  '/api/groups-with-sites',
  '/api/configs',
] as const;

function getDefaultCache(): Cache | null {
  try {
    if (typeof caches !== 'undefined' && 'default' in caches) {
      return (caches as unknown as { default: Cache }).default;
    }
  } catch {
    // 非 Cloudflare Runtime 环境安全降级
  }
  return null;
}

function buildCacheRequest(request: Request, path: string): Request {
  const url = new URL(request.url);
  return new Request(`${url.origin}${path}?_cache=public_v1`, {
    method: 'GET',
  });
}

/**
 * 尝试从 Cloudflare 边缘缓存命中访客只读响应
 */
export async function matchPublicCache(
  request: Request,
  path: string
): Promise<Response | null> {
  const cache = getDefaultCache();
  if (!cache) return null;

  const cached = await cache.match(buildCacheRequest(request, path));
  if (!cached) return null;

  const headers = new Headers(cached.headers);
  const cors = getCorsHeaders(request);
  for (const [k, v] of Object.entries(cors)) {
    headers.set(k, v);
  }
  headers.set('X-Cache', 'HIT');

  return new Response(cached.body, {
    status: cached.status,
    statusText: cached.statusText,
    headers,
  });
}

/**
 * 将访客只读响应写入 Cloudflare 边缘缓存
 */
export function putPublicCache(
  request: Request,
  path: string,
  response: Response,
  ctx?: ExecutionContext,
  sMaxAge = 300
): Response {
  const cache = getDefaultCache();
  if (!cache) return response;

  const cacheReq = buildCacheRequest(request, path);
  const toCacheHeaders = new Headers(response.headers);
  toCacheHeaders.set(
    'Cache-Control',
    `public, max-age=30, s-maxage=${sMaxAge}, stale-while-revalidate=600`
  );
  toCacheHeaders.delete('Set-Cookie');

  const cacheResponse = new Response(response.clone().body, {
    status: response.status,
    headers: toCacheHeaders,
  });

  const writePromise = cache.put(cacheReq, cacheResponse).catch(() => undefined);
  if (ctx) {
    ctx.waitUntil(writePromise);
  }

  const clientHeaders = new Headers(response.headers);
  clientHeaders.set(
    'Cache-Control',
    `public, max-age=30, s-maxage=${sMaxAge}, stale-while-revalidate=600`
  );
  clientHeaders.set('X-Cache', 'MISS');

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: clientHeaders,
  });
}

/**
 * 任何数据写操作后自动清除 Cloudflare 边缘公开缓存
 */
export function purgePublicCache(request: Request, ctx?: ExecutionContext): void {
  const cache = getDefaultCache();
  if (!cache) return;

  const purgePromise = Promise.all(
    PUBLIC_CACHE_PATHS.map((p) =>
      cache.delete(buildCacheRequest(request, p)).catch(() => false)
    )
  );

  if (ctx) {
    ctx.waitUntil(purgePromise);
  }
}
