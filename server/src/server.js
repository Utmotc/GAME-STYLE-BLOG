import http from 'node:http';
import { URL } from 'node:url';
import { config } from './config.js';
import { closePool } from './db.js';
import {
  ApiError,
  CODE,
  Router,
  clientIp,
  envelope,
  readJsonBody,
  sendJson,
} from './http.js';
import { resolveUser } from './auth.js';
import registerAuthRoutes from './routes/auth.js';
import registerCheckinRoutes from './routes/checkins.js';
import registerPostRoutes from './routes/posts.js';
import registerShopRoutes from './routes/shop.js';
import registerSiteRoutes from './routes/site.js';
import registerAdminRoutes from './routes/admin.js';
import registerGameRoutes from './routes/game.js';

if (!config.jwtSecret || config.jwtSecret.length < 32) {
  console.error(
    '[yanbian-api] 启动失败：JWT_SECRET 缺失或长度不足 32 字符。请在 server/.env 中配置随机密钥。'
  );
  process.exit(1);
}

const router = new Router();
registerAuthRoutes(router);
registerCheckinRoutes(router);
registerPostRoutes(router);
registerShopRoutes(router);
registerSiteRoutes(router);
registerAdminRoutes(router);
registerGameRoutes(router);

router.get('/api/v1/health', async () => ({
  code: CODE.OK,
  message: 'OK',
  data: { status: 'up', uptime: Math.round(process.uptime()), time: new Date().toISOString() },
}));

const isEnvelope = (value) =>
  value &&
  typeof value === 'object' &&
  typeof value.code === 'number' &&
  'data' in value;

const normalizeResult = (result) => {
  if (isEnvelope(result)) {
    return {
      code: result.code,
      message: result.message || 'OK',
      data: result.data,
      timestamp: result.timestamp || new Date().toISOString(),
    };
  }
  return envelope(CODE.OK, 'OK', result ?? null);
};

const statusForCode = (code) => {
  switch (code) {
    case CODE.BAD_REQUEST:
      return 400;
    case CODE.UNAUTHORIZED:
      return 401;
    case CODE.FORBIDDEN:
    case CODE.BANNED:
      return 403;
    case CODE.NOT_FOUND:
      return 404;
    case CODE.CONFLICT:
      return 409;
    case CODE.UNPROCESSABLE:
      return 422;
    case CODE.RATE_LIMITED:
      return 429;
    default:
      return code === CODE.OK ? 200 : 500;
  }
};

const mapPgError = (err) => {
  if (err && typeof err.code === 'string') {
    if (err.code === '23505') {
      return new ApiError(CODE.CONFLICT, '数据已存在（唯一性约束冲突）');
    }
    if (err.code === '23503') {
      return new ApiError(CODE.BAD_REQUEST, '关联数据不存在');
    }
    if (err.code === '23514') {
      return new ApiError(CODE.BAD_REQUEST, '数据校验未通过');
    }
    if (err.code === '22P02') {
      return new ApiError(CODE.BAD_REQUEST, '参数格式不正确');
    }
  }
  return null;
};

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-site',
};

function handleCors(req, res) {
  if (!config.corsOrigin) return false;
  const origin = req.headers.origin;
  if (!origin) return false;
  const allowed = config.corsOrigin === '*' || config.corsOrigin.split(',').map((o) => o.trim()).includes(origin);
  if (!allowed) return false;
  res.setHeader('Access-Control-Allow-Origin', config.corsOrigin === '*' ? '*' : origin);
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Max-Age', '86400');
  res.setHeader('Vary', 'Origin');
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return true;
  }
  return false;
}

const server = http.createServer(async (req, res) => {
  const startedAt = Date.now();
  let url;
  try {
    url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  } catch {
    return sendJson(res, 400, envelope(CODE.BAD_REQUEST, '非法请求路径'), SECURITY_HEADERS);
  }

  if (Object.keys(SECURITY_HEADERS).length) {
    for (const [key, value] of Object.entries(SECURITY_HEADERS)) res.setHeader(key, value);
  }
  if (handleCors(req, res)) return;

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  const matched = router.match(req.method, url.pathname);
  if (!matched) {
    return sendJson(res, 404, envelope(CODE.NOT_FOUND, '接口不存在'), SECURITY_HEADERS);
  }
  if (matched.methodNotAllowed) {
    return sendJson(res, 405, envelope(CODE.BAD_REQUEST, '请求方法不被允许'), SECURITY_HEADERS);
  }

  const { route, params } = matched;
  const ctx = {
    req,
    res,
    params,
    query: url.searchParams,
    ip: clientIp(req, config.trustProxy),
    user: null,
    body: {},
    route: route.pattern,
  };

  try {
    if (req.headers.authorization) {
      ctx.user = await resolveUser(req);
      if (!ctx.user) {
        throw new ApiError(CODE.UNAUTHORIZED, '登录状态已过期，请重新登录');
      }
    }

    if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
      ctx.body = await readJsonBody(req);
    }

    const result = await route.handler(ctx);
    const payload = normalizeResult(result);
    sendJson(res, statusForCode(payload.code), payload, SECURITY_HEADERS);
  } catch (err) {
    let apiErr = err instanceof ApiError ? err : mapPgError(err);
    if (!apiErr) {
      console.error(`[yanbian-api] ${req.method} ${url.pathname} ->`, err);
      apiErr = new ApiError(CODE.INTERNAL, '服务器内部错误');
    } else if (apiErr.code === CODE.INTERNAL) {
      console.error(`[yanbian-api] ${req.method} ${url.pathname} ->`, err);
    }
    const payload = envelope(apiErr.code, apiErr.message, apiErr.data ?? null);
    if (apiErr.code === CODE.UNAUTHORIZED || apiErr.code === CODE.BANNED) {
      res.setHeader('WWW-Authenticate', 'Bearer');
    }
    sendJson(res, apiErr.status || statusForCode(apiErr.code), payload, SECURITY_HEADERS);
  } finally {
    if (url.pathname !== '/api/v1/health') {
      const elapsed = Date.now() - startedAt;
      if (elapsed > 300) {
        console.log(`[yanbian-api] slow ${req.method} ${url.pathname} ${elapsed}ms`);
      }
    }
  }
});

server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;

server.listen(config.port, config.host, () => {
  console.log(
    `[yanbian-api] listening on http://${config.host}:${config.port} (tz=${config.timezone}, env=${
      process.env.NODE_ENV || 'production'
    })`
  );
});

let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[yanbian-api] received ${signal}, shutting down...`);
  server.close(async () => {
    try {
      await closePool();
    } catch (err) {
      console.error('[yanbian-api] pool close error', err.message);
    }
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', (reason) => {
  console.error('[yanbian-api] unhandledRejection:', reason);
});
process.on('uncaughtException', (err) => {
  console.error('[yanbian-api] uncaughtException:', err);
});

export { server, router };