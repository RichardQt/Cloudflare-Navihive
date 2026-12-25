import type { Group, Site } from '../../src/API/http';

export interface LoginInput {
  username?: string;
  password?: string;
  rememberMe?: boolean;
}

export interface GroupInput {
  name?: string;
  order_num?: number;
  is_public?: number;
}

export interface SiteInput {
  group_id?: number;
  name?: string;
  url?: string;
  icon?: string;
  description?: string;
  notes?: string;
  order_num?: number;
  is_public?: number;
}

export interface ConfigInput {
  value?: string;
}

export class SimpleRateLimiter {
  private requests: Map<string, { count: number; resetTime: number }> = new Map();
  private readonly maxRequests: number;
  private readonly windowMs: number;

  constructor(maxRequests = 5, windowMinutes = 15) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMinutes * 60 * 1000;
  }

  check(identifier: string): boolean {
    const now = Date.now();
    const record = this.requests.get(identifier);

    if (record && now > record.resetTime) {
      this.requests.delete(identifier);
    }

    const current = this.requests.get(identifier) || {
      count: 0,
      resetTime: now + this.windowMs,
    };

    if (current.count >= this.maxRequests) {
      return false;
    }

    current.count++;
    this.requests.set(identifier, current);
    return true;
  }

  getRemaining(identifier: string): number {
    const record = this.requests.get(identifier);
    if (!record || Date.now() > record.resetTime) {
      return this.maxRequests;
    }
    return Math.max(0, this.maxRequests - record.count);
  }
}

const MAX_BODY_SIZE = 1024 * 1024; // 1MB

export async function validateRequestBody(request: Request): Promise<unknown> {
  const contentLength = request.headers.get('Content-Length');
  if (contentLength && parseInt(contentLength, 10) > MAX_BODY_SIZE) {
    throw new Error('请求体过大，最大允许 1MB');
  }

  const bodyText = await request.text();
  if (bodyText.length > MAX_BODY_SIZE) {
    throw new Error('请求体过大，最大允许 1MB');
  }

  try {
    return JSON.parse(bodyText);
  } catch {
    throw new Error('无效的 JSON 格式');
  }
}

export function validateLogin(data: LoginInput): { valid: boolean; errors?: string[] } {
  const errors: string[] = [];
  if (!data.username || typeof data.username !== 'string') {
    errors.push('用户名不能为空且必须是字符串');
  }
  if (!data.password || typeof data.password !== 'string') {
    errors.push('密码不能为空且必须是字符串');
  }
  if (data.rememberMe !== undefined && typeof data.rememberMe !== 'boolean') {
    errors.push('记住我选项必须是布尔值');
  }
  return { valid: errors.length === 0, errors };
}

export function validateGroup(data: GroupInput): {
  valid: boolean;
  errors?: string[];
  sanitizedData?: Group;
} {
  const errors: string[] = [];
  const sanitizedData: Partial<Group> = {};

  if (!data.name || typeof data.name !== 'string' || data.name.trim() === '') {
    errors.push('分组名称不能为空且必须是字符串');
  } else {
    sanitizedData.name = data.name.trim();
  }

  if (data.order_num === undefined || typeof data.order_num !== 'number') {
    errors.push('排序号必须是数字');
  } else {
    sanitizedData.order_num = data.order_num;
  }

  sanitizedData.is_public = data.is_public !== undefined ? (data.is_public ? 1 : 0) : 1;

  return {
    valid: errors.length === 0,
    errors,
    sanitizedData: errors.length === 0 ? (sanitizedData as Group) : undefined,
  };
}

export function validateSite(data: SiteInput): {
  valid: boolean;
  errors?: string[];
  sanitizedData?: Site;
} {
  const errors: string[] = [];
  const sanitizedData: Partial<Site> = {};

  if (!data.group_id || typeof data.group_id !== 'number') {
    errors.push('分组ID不能为空且必须是数字');
  } else {
    sanitizedData.group_id = data.group_id;
  }

  if (!data.name || typeof data.name !== 'string' || data.name.trim() === '') {
    errors.push('站点名称不能为空且必须是字符串');
  } else {
    sanitizedData.name = data.name.trim();
  }

  if (!data.url || typeof data.url !== 'string' || data.url.trim() === '') {
    errors.push('站点URL不能为空且必须是字符串');
  } else {
    let url = data.url.trim();
    if (!/^https?:\/\//i.test(url)) {
      url = 'https://' + url;
    }
    try {
      new URL(url);
      sanitizedData.url = url;
    } catch {
      errors.push('无效的URL格式');
    }
  }

  if (data.icon !== undefined && data.icon !== '') {
    if (typeof data.icon !== 'string') {
      errors.push('图标URL必须是字符串');
    } else {
      let iconUrl = data.icon.trim();
      if (iconUrl.startsWith('/')) {
        sanitizedData.icon = iconUrl;
      } else {
        if (!/^https?:\/\//i.test(iconUrl) && !/^data:/i.test(iconUrl)) {
          iconUrl = 'https://' + iconUrl;
        }
        try {
          new URL(iconUrl);
          sanitizedData.icon = iconUrl;
        } catch {
          errors.push('无效的图标URL格式');
        }
      }
    }
  } else {
    sanitizedData.icon = '';
  }

  sanitizedData.description = typeof data.description === 'string' ? data.description.trim() : '';
  sanitizedData.notes = typeof data.notes === 'string' ? data.notes.trim() : '';
  sanitizedData.order_num = typeof data.order_num === 'number' ? data.order_num : 0;
  sanitizedData.is_public = data.is_public !== undefined ? (data.is_public ? 1 : 0) : 1;

  return {
    valid: errors.length === 0,
    errors,
    sanitizedData: errors.length === 0 ? (sanitizedData as Site) : undefined,
  };
}

export function validateConfig(data: ConfigInput): { valid: boolean; errors?: string[] } {
  const errors: string[] = [];
  if (data.value === undefined || typeof data.value !== 'string') {
    errors.push('配置值必须是字符串类型');
  }
  return { valid: errors.length === 0, errors };
}

export function validateExportData(data: unknown): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!data || typeof data !== 'object') {
    errors.push('数据必须是对象');
    return { valid: false, errors };
  }

  const d = data as Record<string, unknown>;
  if (!d.version || typeof d.version !== 'string') {
    errors.push('缺少或无效的版本信息');
  }
  if (!d.exportDate || typeof d.exportDate !== 'string') {
    errors.push('缺少或无效的导出日期');
  }

  if (!Array.isArray(d.groups)) {
    errors.push('groups 必须是数组');
  } else {
    d.groups.forEach((group: unknown, index: number) => {
      if (!group || typeof group !== 'object') {
        errors.push(`groups[${index}]: 必须是对象`);
        return;
      }
      const g = group as Record<string, unknown>;
      if (!g.name || typeof g.name !== 'string') {
        errors.push(`groups[${index}]: name 必须是字符串`);
      }
      if (typeof g.order_num !== 'number') {
        errors.push(`groups[${index}]: order_num 必须是数字`);
      }
    });
  }

  if (!Array.isArray(d.sites)) {
    errors.push('sites 必须是数组');
  } else {
    d.sites.forEach((site: unknown, index: number) => {
      if (!site || typeof site !== 'object') {
        errors.push(`sites[${index}]: 必须是对象`);
        return;
      }
      const s = site as Record<string, unknown>;
      if (!s.name || typeof s.name !== 'string') {
        errors.push(`sites[${index}]: name 必须是字符串`);
      }
      if (!s.url || typeof s.url !== 'string') {
        errors.push(`sites[${index}]: url 必须是字符串`);
      } else {
        try {
          new URL(s.url);
        } catch {
          errors.push(`sites[${index}]: url 格式无效`);
        }
      }
      if (typeof s.group_id !== 'number') {
        errors.push(`sites[${index}]: group_id 必须是数字`);
      }
      if (typeof s.order_num !== 'number') {
        errors.push(`sites[${index}]: order_num 必须是数字`);
      }
    });
  }

  if (!d.configs || typeof d.configs !== 'object') {
    errors.push('configs 必须是对象');
  }

  return { valid: errors.length === 0, errors };
}
