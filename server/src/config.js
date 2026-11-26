import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

/** 读取 server/.env（如果存在），不覆盖已注入的环境变量 */
function loadEnvFile() {
  const envPath = resolve(rootDir, '.env');
  if (!existsSync(envPath)) return;
  const raw = readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

loadEnvFile();

const bool = (value, fallback = false) => {
  if (value === undefined || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
};

export const config = {
  rootDir,
  host: process.env.HOST || '127.0.0.1',
  port: Number(process.env.PORT || 3100),
  databaseUrl:
    process.env.DATABASE_URL ||
    'postgres://yanbian:yanbian@127.0.0.1:5432/yanbian',
  jwtSecret: process.env.JWT_SECRET || '',
  tokenTtlSeconds: Number(process.env.TOKEN_TTL_SECONDS || 7 * 24 * 3600),
  timezone: process.env.APP_TIMEZONE || 'Asia/Shanghai',
  /** 允许跨域的前端来源（留空表示仅同源部署，不发送 CORS 头） */
  corsOrigin: process.env.CORS_ORIGIN || '',
  trustProxy: bool(process.env.TRUST_PROXY, true),
  /** 初始管理员账号只在执行 npm run seed 时使用，凭据必须来自环境变量（server/.env），仓库内不留默认密码 */
  adminUsername: process.env.SEED_ADMIN_USERNAME || 'admin',
  adminPassword: process.env.SEED_ADMIN_PASSWORD || '',
  adminEmail: process.env.SEED_ADMIN_EMAIL || 'admin@example.com',
  /** 默认不再创建任何演示/体验账号，玩家只能通过注册页自行注册 */
  demoUsername: process.env.SEED_DEMO_USERNAME || '',
  demoPassword: process.env.SEED_DEMO_PASSWORD || '',
  registerGold: Number(process.env.REGISTER_GOLD || 100),
  rateLimit: {
    login: { windowMs: 60_000, max: Number(process.env.RATE_LOGIN_MAX || 10) },
    register: { windowMs: 60_000, max: Number(process.env.RATE_REGISTER_MAX || 6) },
    comment: { windowMs: 60_000, max: Number(process.env.RATE_COMMENT_MAX || 3) },
    checkin: { windowMs: 10_000, max: Number(process.env.RATE_CHECKIN_MAX || 6) },
    unlock: { windowMs: 10_000, max: Number(process.env.RATE_UNLOCK_MAX || 10) },
  },
};

if (!config.jwtSecret) {
  console.warn(
    '[yanbian-api] 警告：缺少 JWT_SECRET 环境变量，仅 migrate/seed 脚本可运行；HTTP 服务启动时会拒绝启动。'
  );
}