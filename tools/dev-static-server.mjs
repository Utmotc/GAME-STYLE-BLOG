import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2] || 'dist');
const port = Number(process.argv[3] || 8080);
const apiTarget = process.env.API_TARGET || 'http://127.0.0.1:3101';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

const safeJoin = (base, target) => {
  const resolved = path.resolve(base, '.' + target);
  return resolved.startsWith(base) ? resolved : null;
};

const serveFile = async (res, filePath) => {
  const data = await readFile(filePath);
  res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
  res.end(data);
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');

  if (url.pathname.startsWith('/api/')) {
    const headers = { ...req.headers };
    delete headers.host;
    const body = ['GET', 'HEAD'].includes(req.method) ? undefined : await readBody(req);
    // Node 原生 fetch 会复用 keep-alive 连接，上游空闲关闭后首次请求可能直接 fetch failed，
    // 这里对连接级失败重试一次，避免本地预览偶发 502。
    const callUpstream = () =>
      fetch(`${apiTarget}${url.pathname}${url.search}`, {
        method: req.method,
        headers,
        body,
      });
    try {
      let upstream;
      try {
        upstream = await callUpstream();
      } catch (firstErr) {
        await new Promise((resolve) => setTimeout(resolve, 80));
        upstream = await callUpstream();
        if (!upstream) throw firstErr;
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      const outHeaders = {};
      upstream.headers.forEach((value, key) => {
        if (!['content-encoding', 'content-length', 'transfer-encoding'].includes(key)) {
          outHeaders[key] = value;
        }
      });
      res.writeHead(upstream.status, outHeaders);
      res.end(buf);
    } catch (err) {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ code: 502, message: `proxy error: ${err.message}`, data: null }));
    }
    return;
  }

  let pathname = decodeURIComponent(url.pathname);
  if (pathname.endsWith('/')) pathname += 'index.html';
  const filePath = safeJoin(root, pathname);
  if (!filePath) {
    res.writeHead(403).end('forbidden');
    return;
  }
  try {
    const info = await stat(filePath);
    if (info.isFile()) return serveFile(res, filePath);
  } catch {
    /* fall through */
  }
  // 目录形式（trailingSlash: always）或 404 回退
  for (const candidate of [filePath + '/index.html', path.join(root, '404.html')]) {
    if (existsSync(candidate)) return serveFile(res, candidate);
  }
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('not found');
});

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

server.listen(port, '127.0.0.1', () => {
  console.log(`[dev-static] serving ${root} on http://127.0.0.1:${port} (api -> ${apiTarget})`);
});