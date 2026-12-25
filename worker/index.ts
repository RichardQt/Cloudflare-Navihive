import {
  NavigationAPI,
  type LoginRequest,
  type ExportData,
  type Group,
  type Site,
} from '../src/API/http';
import {
  getCorsHeaders,
  createJsonResponse,
  createResponse,
  createErrorResponse,
  log,
} from './utils/cors';
import { matchPublicCache, putPublicCache, purgePublicCache } from './utils/cache';
import {
  SimpleRateLimiter,
  validateRequestBody,
  validateLogin,
  validateGroup,
  validateSite,
  validateConfig,
  validateExportData,
  type LoginInput,
  type GroupInput,
  type SiteInput,
  type ConfigInput,
} from './utils/validation';
import { handleFaviconProxy } from './routes/favicon';

const loginRateLimiter = new SimpleRateLimiter(5, 15);

const READ_ONLY_ROUTES = [
  { method: 'GET', path: '/api/groups' },
  { method: 'GET', path: '/api/sites' },
  { method: 'GET', path: '/api/configs' },
  { method: 'GET', path: '/api/groups-with-sites' },
  { method: 'GET', path: '/api/bootstrap' },
] as const;

function extractToken(request: Request): string | null {
  const cookieHeader = request.headers.get('Cookie');
  if (cookieHeader) {
    for (const part of cookieHeader.split(';')) {
      const idx = part.indexOf('=');
      if (idx > 0) {
        const key = part.slice(0, idx).trim();
        const val = part.slice(idx + 1).trim();
        if (key === 'auth_token' && val) {
          return val;
        }
      }
    }
  }

  const authHeader = request.headers.get('Authorization');
  if (authHeader) {
    const [scheme, token] = authHeader.split(' ');
    if (scheme === 'Bearer' && token) {
      return token;
    }
  }

  return null;
}

export default {
  async fetch(request: Request, env: Env, ctx?: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: getCorsHeaders(request),
      });
    }

    if (!url.pathname.startsWith('/api/')) {
      return createResponse('Not Found', request, { status: 404 });
    }

    const path = url.pathname.replace('/api/', '');
    const method = request.method;

    try {
      // Favicon 边缘代理端点（公开、长缓存、无需访问 D1）
      if (path === 'favicon' && method === 'GET') {
        return handleFaviconProxy(request, ctx);
      }

      const api = new NavigationAPI(env);
      const authEnabled = api.isAuthEnabled();
      const authRequiredForRead = env.AUTH_REQUIRED_FOR_READ === 'true';

      // 首屏聚合端点 GET /api/bootstrap（1 次 RTT + Cloudflare Edge Cache）
      if (path === 'bootstrap' && method === 'GET') {
        const token = extractToken(request);
        let isAuthenticated = !authEnabled;

        if (authEnabled && token) {
          try {
            const verifyResult = await api.verifyToken(token);
            isAuthenticated = verifyResult.valid;
          } catch {
            isAuthenticated = false;
          }
        }

        // 未认证且禁止访客只读时，返回空数据并告知需要登录
        if (authEnabled && authRequiredForRead && !isAuthenticated) {
          return createJsonResponse(
            {
              authenticated: false,
              authEnabled: true,
              authRequiredForRead: true,
              groups: [],
              configs: {},
            },
            request,
            { headers: { 'Cache-Control': 'private, no-store' } }
          );
        }

        // 访客只读态：优先命中 Cloudflare Edge Cache
        if (authEnabled && !isAuthenticated) {
          const cached = await matchPublicCache(request, '/api/bootstrap');
          if (cached) return cached;

          const data = await api.getBootstrapData(true);
          const res = createJsonResponse(
            {
              authenticated: false,
              authEnabled: true,
              authRequiredForRead: false,
              ...data,
            },
            request
          );
          return putPublicCache(request, '/api/bootstrap', res, ctx, 300);
        }

        // 管理员已认证或未启用认证：直连 D1 batch 返回全部数据
        const data = await api.getBootstrapData(false);
        return createJsonResponse(
          {
            authenticated: isAuthenticated,
            authEnabled,
            authRequiredForRead,
            ...data,
          },
          request,
          { headers: { 'Cache-Control': 'private, no-store' } }
        );
      }

      // 登录
      if (path === 'login' && method === 'POST') {
        try {
          const clientIP =
            request.headers.get('CF-Connecting-IP') ||
            request.headers.get('X-Forwarded-For') ||
            'unknown';

          if (!loginRateLimiter.check(clientIP)) {
            log({
              level: 'warn',
              message: '登录速率限制触发',
              path: '/api/login',
              method: 'POST',
              details: { clientIP, remaining: loginRateLimiter.getRemaining(clientIP) },
            });
            return createJsonResponse(
              {
                success: false,
                message: '登录尝试次数过多，请稍后再试 (15分钟内最多5次)',
              },
              request,
              { status: 429 }
            );
          }

          const loginData = (await validateRequestBody(request)) as LoginInput;
          const validation = validateLogin(loginData);
          if (!validation.valid) {
            return createJsonResponse(
              { success: false, message: `验证失败: ${validation.errors?.join(', ')}` },
              request,
              { status: 400 }
            );
          }

          const result = await api.login(loginData as LoginRequest);
          if (result.success && result.token) {
            const maxAge = loginData.rememberMe ? 30 * 24 * 60 * 60 : 7 * 24 * 60 * 60;
            const isSecure = url.protocol === 'https:';
            const cookieParts = [
              `auth_token=${result.token}`,
              'HttpOnly',
              ...(isSecure ? ['Secure'] : []),
              'SameSite=Strict',
              `Max-Age=${maxAge}`,
              'Path=/',
            ];

            return createJsonResponse(
              { success: true, message: result.message },
              request,
              { headers: { 'Set-Cookie': cookieParts.join('; ') } }
            );
          }

          return createJsonResponse(result, request);
        } catch (error) {
          return createJsonResponse(
            { success: false, message: error instanceof Error ? error.message : '请求无效' },
            request,
            { status: 400 }
          );
        }
      }

      // 登出
      if (path === 'logout' && method === 'POST') {
        const isSecure = url.protocol === 'https:';
        const cookieParts = [
          'auth_token=',
          'HttpOnly',
          ...(isSecure ? ['Secure'] : []),
          'SameSite=Strict',
          'Max-Age=0',
          'Path=/',
        ];
        return createJsonResponse(
          { success: true, message: '登出成功' },
          request,
          { headers: { 'Set-Cookie': cookieParts.join('; ') } }
        );
      }

      // 认证状态检查（保持向后兼容）
      if (path === 'auth/status' && method === 'GET') {
        if (!authEnabled) {
          return createJsonResponse({ authenticated: true }, request);
        }
        const token = extractToken(request);
        if (token) {
          try {
            const result = await api.verifyToken(token);
            return createJsonResponse({ authenticated: result.valid }, request);
          } catch {
            return createJsonResponse({ authenticated: false }, request);
          }
        }
        return createJsonResponse({ authenticated: false }, request);
      }

      // 初始化数据库
      if (path === 'init' && method === 'GET') {
        const initResult = await api.initDB();
        purgePublicCache(request, ctx);
        if (initResult.alreadyInitialized) {
          return createResponse('数据库已经初始化过，无需重复初始化', request, { status: 200 });
        }
        return createResponse('数据库初始化成功', request, { status: 200 });
      }

      // 条件认证中间件
      let isAuthenticated = !authEnabled;
      if (authEnabled) {
        const requestPath = `/api/${path}`;
        const isReadOnlyRoute = READ_ONLY_ROUTES.some(
          (route) => route.method === method && route.path === requestPath
        );
        const shouldRequireAuth = !isReadOnlyRoute || authRequiredForRead;

        const token = extractToken(request);
        if (token) {
          try {
            const verifyResult = await api.verifyToken(token);
            if (verifyResult.valid) {
              isAuthenticated = true;
            }
          } catch {
            isAuthenticated = false;
          }
        }

        if (shouldRequireAuth && !isAuthenticated) {
          return createResponse('请先登录', request, {
            status: 401,
            headers: { 'WWW-Authenticate': 'Bearer' },
          });
        }
      }

      // GET /api/groups-with-sites
      if (path === 'groups-with-sites' && method === 'GET') {
        if (authEnabled && !isAuthenticated) {
          const cached = await matchPublicCache(request, '/api/groups-with-sites');
          if (cached) return cached;
          const groups = await api.getGroupsWithSites(true);
          return putPublicCache(
            request,
            '/api/groups-with-sites',
            createJsonResponse(groups, request),
            ctx,
            300
          );
        }
        const groups = await api.getGroupsWithSites(false);
        return createJsonResponse(groups, request, {
          headers: { 'Cache-Control': 'private, no-store' },
        });
      }

      // GET /api/groups
      if (path === 'groups' && method === 'GET') {
        let query = 'SELECT * FROM groups';
        const params: number[] = [];
        if (!isAuthenticated) {
          query += ' WHERE is_public = ?';
          params.push(1);
        }
        query += ' ORDER BY order_num ASC';
        const result = await env.DB.prepare(query).bind(...params).all();
        return createJsonResponse(result.results || [], request);
      }

      // GET /api/groups/:id
      if (path.startsWith('groups/') && method === 'GET') {
        const id = parseInt(path.split('/')[1] || '', 10);
        if (isNaN(id)) {
          return createJsonResponse({ error: '无效的ID' }, request, { status: 400 });
        }
        const group = await api.getGroup(id);
        return createJsonResponse(group, request);
      }

      // POST /api/groups
      if (path === 'groups' && method === 'POST') {
        const data = (await validateRequestBody(request)) as GroupInput;
        const validation = validateGroup(data);
        if (!validation.valid) {
          return createJsonResponse(
            { success: false, message: `验证失败: ${validation.errors?.join(', ')}` },
            request,
            { status: 400 }
          );
        }
        const result = await api.createGroup(validation.sanitizedData as Group);
        purgePublicCache(request, ctx);
        return createJsonResponse(result, request);
      }

      // PUT /api/groups/:id
      if (path.startsWith('groups/') && method === 'PUT') {
        const id = parseInt(path.split('/')[1] || '', 10);
        if (isNaN(id)) {
          return createJsonResponse({ error: '无效的ID' }, request, { status: 400 });
        }
        const data = (await validateRequestBody(request)) as Partial<Group>;
        if (
          data.name !== undefined &&
          (typeof data.name !== 'string' || data.name.trim() === '')
        ) {
          return createJsonResponse(
            { success: false, message: '分组名称不能为空且必须是字符串' },
            request,
            { status: 400 }
          );
        }
        if (data.order_num !== undefined && typeof data.order_num !== 'number') {
          return createJsonResponse(
            { success: false, message: '排序号必须是数字' },
            request,
            { status: 400 }
          );
        }
        const result = await api.updateGroup(id, data);
        purgePublicCache(request, ctx);
        return createJsonResponse(result, request);
      }

      // DELETE /api/groups/:id
      if (path.startsWith('groups/') && method === 'DELETE') {
        const id = parseInt(path.split('/')[1] || '', 10);
        if (isNaN(id)) {
          return createJsonResponse({ error: '无效的ID' }, request, { status: 400 });
        }
        const result = await api.deleteGroup(id);
        purgePublicCache(request, ctx);
        return createJsonResponse({ success: result }, request);
      }

      // GET /api/sites
      if (path === 'sites' && method === 'GET') {
        let query = 'SELECT s.* FROM sites s INNER JOIN groups g ON s.group_id = g.id';
        const groupId = url.searchParams.get('groupId');
        const conditions: string[] = [];
        const params: (string | number)[] = [];

        if (groupId) {
          conditions.push('s.group_id = ?');
          params.push(parseInt(groupId, 10));
        }
        if (!isAuthenticated) {
          conditions.push('g.is_public = ?');
          params.push(1);
          conditions.push('s.is_public = ?');
          params.push(1);
        }
        if (conditions.length > 0) {
          query += ' WHERE ' + conditions.join(' AND ');
        }
        query += ' ORDER BY s.group_id ASC, s.order_num ASC';

        const result = await env.DB.prepare(query).bind(...params).all();
        return createJsonResponse(result.results || [], request);
      }

      // GET /api/sites/:id
      if (path.startsWith('sites/') && method === 'GET') {
        const id = parseInt(path.split('/')[1] || '', 10);
        if (isNaN(id)) {
          return createJsonResponse({ error: '无效的ID' }, request, { status: 400 });
        }
        const site = await api.getSite(id);
        return createJsonResponse(site, request);
      }

      // POST /api/sites
      if (path === 'sites' && method === 'POST') {
        const data = (await validateRequestBody(request)) as SiteInput;
        const validation = validateSite(data);
        if (!validation.valid) {
          return createJsonResponse(
            { success: false, message: `验证失败: ${validation.errors?.join(', ')}` },
            request,
            { status: 400 }
          );
        }
        const result = await api.createSite(validation.sanitizedData as Site);
        purgePublicCache(request, ctx);
        return createJsonResponse(result, request);
      }

      // PUT /api/sites/:id
      if (path.startsWith('sites/') && method === 'PUT') {
        const id = parseInt(path.split('/')[1] || '', 10);
        if (isNaN(id)) {
          return createJsonResponse({ error: '无效的ID' }, request, { status: 400 });
        }
        const data = (await validateRequestBody(request)) as Partial<Site>;
        if (data.url !== undefined) {
          let siteUrl = data.url.trim();
          if (!/^https?:\/\//i.test(siteUrl)) {
            siteUrl = 'https://' + siteUrl;
          }
          try {
            new URL(siteUrl);
            data.url = siteUrl;
          } catch {
            return createJsonResponse({ success: false, message: '无效的URL格式' }, request, {
              status: 400,
            });
          }
        }
        if (data.icon !== undefined && data.icon !== '') {
          let iconUrl = data.icon.trim();
          if (!iconUrl.startsWith('/')) {
            if (!/^https?:\/\//i.test(iconUrl) && !/^data:/i.test(iconUrl)) {
              iconUrl = 'https://' + iconUrl;
            }
            try {
              new URL(iconUrl);
              data.icon = iconUrl;
            } catch {
              return createJsonResponse(
                { success: false, message: '无效的图标URL格式' },
                request,
                { status: 400 }
              );
            }
          } else {
            data.icon = iconUrl;
          }
        }
        const result = await api.updateSite(id, data);
        purgePublicCache(request, ctx);
        return createJsonResponse(result, request);
      }

      // DELETE /api/sites/:id
      if (path.startsWith('sites/') && method === 'DELETE') {
        const id = parseInt(path.split('/')[1] || '', 10);
        if (isNaN(id)) {
          return createJsonResponse({ error: '无效的ID' }, request, { status: 400 });
        }
        const result = await api.deleteSite(id);
        purgePublicCache(request, ctx);
        return createJsonResponse({ success: result }, request);
      }

      // PUT /api/group-orders
      if (path === 'group-orders' && method === 'PUT') {
        const data = (await validateRequestBody(request)) as Array<{
          id: number;
          order_num: number;
        }>;
        if (!Array.isArray(data)) {
          return createJsonResponse({ success: false, message: '排序数据必须是数组' }, request, {
            status: 400,
          });
        }
        for (const item of data) {
          if (
            !item.id ||
            typeof item.id !== 'number' ||
            item.order_num === undefined ||
            typeof item.order_num !== 'number'
          ) {
            return createJsonResponse(
              { success: false, message: '排序数据格式无效，每个项目必须包含id和order_num' },
              request,
              { status: 400 }
            );
          }
        }
        const result = await api.updateGroupOrder(data);
        purgePublicCache(request, ctx);
        return createJsonResponse({ success: result }, request);
      }

      // PUT /api/site-orders
      if (path === 'site-orders' && method === 'PUT') {
        const data = (await validateRequestBody(request)) as Array<{
          id: number;
          order_num: number;
        }>;
        if (!Array.isArray(data)) {
          return createJsonResponse({ success: false, message: '排序数据必须是数组' }, request, {
            status: 400,
          });
        }
        for (const item of data) {
          if (
            !item.id ||
            typeof item.id !== 'number' ||
            item.order_num === undefined ||
            typeof item.order_num !== 'number'
          ) {
            return createJsonResponse(
              { success: false, message: '排序数据格式无效，每个项目必须包含id和order_num' },
              request,
              { status: 400 }
            );
          }
        }
        const result = await api.updateSiteOrder(data);
        purgePublicCache(request, ctx);
        return createJsonResponse({ success: result }, request);
      }

      // GET /api/configs
      if (path === 'configs' && method === 'GET') {
        if (authEnabled && !isAuthenticated) {
          const cached = await matchPublicCache(request, '/api/configs');
          if (cached) return cached;
          const configs = await api.getConfigs();
          return putPublicCache(
            request,
            '/api/configs',
            createJsonResponse(configs, request),
            ctx,
            300
          );
        }
        const configs = await api.getConfigs();
        return createJsonResponse(configs, request, {
          headers: { 'Cache-Control': 'private, no-store' },
        });
      }

      // PUT /api/configs/batch（一次批量保存全部修改配置）
      if (path === 'configs/batch' && method === 'PUT') {
        const data = (await validateRequestBody(request)) as Record<string, unknown>;
        if (!data || typeof data !== 'object' || Array.isArray(data)) {
          return createJsonResponse({ success: false, message: '配置数据必须是对象' }, request, {
            status: 400,
          });
        }
        const entries: Record<string, string> = {};
        for (const [key, value] of Object.entries(data)) {
          if (typeof value !== 'string') {
            return createJsonResponse(
              { success: false, message: `配置项 ${key} 的值必须是字符串` },
              request,
              { status: 400 }
            );
          }
          entries[key] = value;
        }
        const result = await api.setConfigsBatch(entries);
        purgePublicCache(request, ctx);
        return createJsonResponse({ success: result }, request);
      }

      // GET /api/configs/:key
      if (path.startsWith('configs/') && method === 'GET') {
        const key = path.substring('configs/'.length);
        const value = await api.getConfig(key);
        return createJsonResponse({ key, value }, request);
      }

      // PUT /api/configs/:key
      if (path.startsWith('configs/') && method === 'PUT') {
        const key = path.substring('configs/'.length);
        const data = (await validateRequestBody(request)) as ConfigInput;
        const validation = validateConfig(data);
        if (!validation.valid || data.value === undefined) {
          return createJsonResponse(
            { success: false, message: `验证失败: ${validation.errors?.join(', ')}` },
            request,
            { status: 400 }
          );
        }
        const result = await api.setConfig(key, data.value);
        purgePublicCache(request, ctx);
        return createJsonResponse({ success: result }, request);
      }

      // DELETE /api/configs/:key
      if (path.startsWith('configs/') && method === 'DELETE') {
        const key = path.substring('configs/'.length);
        const result = await api.deleteConfig(key);
        purgePublicCache(request, ctx);
        return createJsonResponse({ success: result }, request);
      }

      // GET /api/export
      if (path === 'export' && method === 'GET') {
        const data = await api.exportData();
        return createJsonResponse(data, request, {
          headers: {
            'Content-Disposition': 'attachment; filename=navhive-data.json',
            'Content-Type': 'application/json',
          },
        });
      }

      // POST /api/import
      if (path === 'import' && method === 'POST') {
        const data = await validateRequestBody(request);
        const validation = validateExportData(data);
        if (!validation.valid) {
          return createJsonResponse(
            { success: false, message: '导入数据验证失败', errors: validation.errors },
            request,
            { status: 400 }
          );
        }
        const result = await api.importData(data as ExportData);
        purgePublicCache(request, ctx);
        return createJsonResponse(result, request);
      }

      return createResponse('API路径不存在', request, { status: 404 });
    } catch (error) {
      return createErrorResponse(error, request, 'API 请求');
    }
  },
} satisfies ExportedHandler<Env>;

interface Env {
  DB: D1Database;
  AUTH_ENABLED?: string;
  AUTH_REQUIRED_FOR_READ?: string;
  AUTH_USERNAME?: string;
  AUTH_PASSWORD?: string;
  AUTH_SECRET?: string;
}
