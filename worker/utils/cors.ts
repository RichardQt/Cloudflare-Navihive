const ALLOWED_ORIGINS = ['http://localhost:5173', 'http://localhost:8788'];

export interface LogData {
  timestamp?: string;
  level: 'info' | 'warn' | 'error';
  message: string;
  errorId?: string;
  path?: string;
  method?: string;
  details?: unknown;
}

export function log(data: LogData): void {
  console.log(
    JSON.stringify({
      ...data,
      timestamp: data.timestamp || new Date().toISOString(),
    })
  );
}

export function getCorsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get('Origin');
  const requestUrl = new URL(request.url);

  let allowedOrigin: string | null = null;
  if (origin) {
    const isAllowed =
      ALLOWED_ORIGINS.includes(origin) ||
      origin.endsWith('.workers.dev') ||
      origin === requestUrl.origin;
    allowedOrigin = isAllowed ? origin : null;
  }

  const finalOrigin = allowedOrigin || requestUrl.origin || ALLOWED_ORIGINS[0] || '';

  return {
    'Access-Control-Allow-Origin': finalOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin, Cookie',
  };
}

export function createJsonResponse(
  data: unknown,
  request: Request,
  options: ResponseInit = {}
): Response {
  const corsHeaders = getCorsHeaders(request);
  return Response.json(data, {
    ...options,
    headers: {
      ...corsHeaders,
      ...(options.headers as Record<string, string>),
    },
  });
}

export function createResponse(
  body: string | null,
  request: Request,
  options: ResponseInit = {}
): Response {
  const corsHeaders = getCorsHeaders(request);
  return new Response(body, {
    ...options,
    headers: {
      ...corsHeaders,
      ...(options.headers as Record<string, string>),
    },
  });
}

export function createErrorResponse(
  error: unknown,
  request: Request,
  context?: string
): Response {
  const errorId = crypto.randomUUID();
  const url = new URL(request.url);

  log({
    level: 'error',
    message: error instanceof Error ? error.message : '未知错误',
    errorId,
    path: url.pathname,
    method: request.method,
    details:
      error instanceof Error
        ? { name: error.name, stack: error.stack }
        : error,
  });

  return createJsonResponse(
    {
      success: false,
      message: context ? `${context}失败` : '处理请求时发生错误',
      errorId,
    },
    request,
    { status: 500 }
  );
}
