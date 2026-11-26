/** 极简 HTTP 路由 / 响应 / 错误信封工具（仅依赖 Node 内置模块） */

export const CODE = {
  OK: 0,
  BAD_REQUEST: 40001,
  UNAUTHORIZED: 40101,
  FORBIDDEN: 40301,
  BANNED: 40302,
  NOT_FOUND: 40401,
  CONFLICT: 40901,
  UNPROCESSABLE: 42201,
  RATE_LIMITED: 42901,
  INTERNAL: 50001,
};

const HTTP_STATUS_BY_CODE = {
  [CODE.OK]: 200,
  [CODE.BAD_REQUEST]: 400,
  [CODE.UNAUTHORIZED]: 401,
  [CODE.FORBIDDEN]: 403,
  [CODE.BANNED]: 403,
  [CODE.NOT_FOUND]: 404,
  [CODE.CONFLICT]: 409,
  [CODE.UNPROCESSABLE]: 422,
  [CODE.RATE_LIMITED]: 429,
  [CODE.INTERNAL]: 500,
};

export class ApiError extends Error {
  constructor(code, message, extra = {}) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = HTTP_STATUS_BY_CODE[code] || 500;
    Object.assign(this, extra);
  }
}

export const badRequest = (message, extra) => new ApiError(CODE.BAD_REQUEST, message, extra);
export const unauthorized = (message = '未登录或登录状态已过期') =>
  new ApiError(CODE.UNAUTHORIZED, message);
export const forbidden = (message, extra) => new ApiError(CODE.FORBIDDEN, message, extra);
export const banned = (message = '账号已被封禁，请联系站点管理员') =>
  new ApiError(CODE.BANNED, message);
export const notFound = (message = '资源不存在') => new ApiError(CODE.NOT_FOUND, message);
export const conflict = (message, extra) => new ApiError(CODE.CONFLICT, message, extra);
export const unprocessable = (message, extra) => new ApiError(CODE.UNPROCESSABLE, message, extra);
export const rateLimited = (message = '操作太频繁，请稍后再试') =>
  new ApiError(CODE.RATE_LIMITED, message);

export function envelope(code = CODE.OK, message = 'OK', data = null) {
  return { code, message, data, timestamp: new Date().toISOString() };
}

export function sendJson(res, status, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(body);
}

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const compilePattern = (pattern) => {
  const keys = [];
  const normalized = pattern.replace(/\/+$/, '') || '/';
  const regex = normalized
    .split('/')
    .map((segment) => {
      if (segment.startsWith(':')) {
        keys.push(segment.slice(1));
        return '([^/]+)';
      }
      if (segment === '*') {
        keys.push('wildcard');
        return '(.*)';
      }
      return escapeRegex(segment);
    })
    .join('/');
  return { regex: new RegExp(`^${regex}/?$`), keys };
};

export class Router {
  constructor() {
    this.routes = [];
  }

  add(method, pattern, handler, options = {}) {
    const { regex, keys } = compilePattern(pattern);
    this.routes.push({ method: method.toUpperCase(), pattern, regex, keys, handler, options });
    return this;
  }

  get(pattern, handler, options) {
    return this.add('GET', pattern, handler, options);
  }

  post(pattern, handler, options) {
    return this.add('POST', pattern, handler, options);
  }

  put(pattern, handler, options) {
    return this.add('PUT', pattern, handler, options);
  }

  patch(pattern, handler, options) {
    return this.add('PATCH', pattern, handler, options);
  }

  delete(pattern, handler, options) {
    return this.add('DELETE', pattern, handler, options);
  }

  match(method, pathname) {
    const upper = method.toUpperCase();
    let pathMatchedButWrongMethod = false;
    for (const route of this.routes) {
      const m = route.regex.exec(pathname);
      if (!m) continue;
      if (route.method !== upper) {
        pathMatchedButWrongMethod = true;
        continue;
      }
      const params = {};
      route.keys.forEach((key, index) => {
        params[key] = decodeURIComponent(m[index + 1] ?? '');
      });
      return { route, params };
    }
    return pathMatchedButWrongMethod ? { methodNotAllowed: true } : null;
  }
}

const MAX_BODY_BYTES = 512 * 1024;

export function readJsonBody(req) {
  return new Promise((resolvePromise, rejectPromise) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        rejectPromise(new ApiError(CODE.BAD_REQUEST, '请求体过大（上限 512KB）'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) return resolvePromise({});
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) return resolvePromise({});
      try {
        const parsed = JSON.parse(raw);
        if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
          return rejectPromise(new ApiError(CODE.BAD_REQUEST, '请求体必须是 JSON 对象'));
        }
        resolvePromise(parsed);
      } catch {
        rejectPromise(new ApiError(CODE.BAD_REQUEST, '请求体不是合法 JSON'));
      }
    });
    req.on('error', rejectPromise);
  });
}

/** 进程内滑动窗口限流（Redis 在起步阶段可选，见架构文档第六节） */
const buckets = new Map();

export function allowRequest(key, { windowMs, max }) {
  const now = Date.now();
  let entry = buckets.get(key);
  if (!entry || now - entry.startedAt > windowMs) {
    entry = { startedAt: now, count: 0 };
    buckets.set(key, entry);
  }
  entry.count += 1;
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) {
      if (now - v.startedAt > 10 * 60_000) buckets.delete(k);
    }
  }
  return entry.count <= max;
}

export function clientIp(req, trustProxy) {
  if (trustProxy) {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.length) {
      return forwarded.split(',')[0].trim();
    }
  }
  return req.socket.remoteAddress || 'unknown';
}

export function requireFields(body, fields) {
  for (const field of fields) {
    const value = body?.[field];
    if (value === undefined || value === null || String(value).trim() === '') {
      throw new ApiError(CODE.BAD_REQUEST, `缺少必填字段：${field}`);
    }
  }
}

export const escapeHtml = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');