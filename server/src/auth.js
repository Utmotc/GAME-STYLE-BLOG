import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { config } from './config.js';
import { one } from './db.js';
import { unauthorized, banned } from './http.js';

const scryptAsync = promisify(crypto.scrypt);

const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };

/**
 * 口令哈希：scrypt（内存困难型 KDF，等价于 Argon2id 的防 GPU 爆破目标）。
 * 存储格式：scrypt$N$r$p$saltHex$hashHex
 */
export async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const derived = await scryptAsync(password, salt, SCRYPT.keylen, {
    N: SCRYPT.N,
    r: SCRYPT.r,
    p: SCRYPT.p,
    maxmem: 64 * 1024 * 1024,
  });
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString('hex')}$${derived.toString('hex')}`;
}

export async function verifyPassword(password, stored) {
  if (typeof stored !== 'string') return false;
  const parts = stored.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const [, nRaw, rRaw, pRaw, saltHex, hashHex] = parts;
  const N = Number(nRaw);
  const r = Number(rRaw);
  const p = Number(pRaw);
  if (!N || !r || !p) return false;
  const salt = Buffer.from(saltHex, 'hex');
  const expected = Buffer.from(hashHex, 'hex');
  let derived;
  try {
    derived = await scryptAsync(password, salt, expected.length, {
      N,
      r,
      p,
      maxmem: 128 * 1024 * 1024,
    });
  } catch {
    return false;
  }
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

const b64urlJson = (value) => Buffer.from(JSON.stringify(value), 'utf8').toString('base64url');
const sign = (input) =>
  crypto.createHmac('sha256', config.jwtSecret).update(input).digest('base64url');

/** 签发 HS256 JWT */
export function signToken(user) {
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    sub: String(user.id),
    username: user.username,
    role: user.role,
    iat: now,
    exp: now + config.tokenTtlSeconds,
    iss: 'yanbian-api',
  };
  const head = b64urlJson({ alg: 'HS256', typ: 'JWT' });
  const body = b64urlJson(payload);
  const signature = sign(`${head}.${body}`);
  return `${head}.${body}.${signature}`;
}

/** 校验签名与有效期，失败返回 null */
export function verifyToken(token) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [head, body, signature] = parts;
  const expected = sign(`${head}.${body}`);
  if (expected.length !== signature.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) return null;
  let payload;
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  if (!payload || typeof payload.exp !== 'number') return null;
  if (payload.exp * 1000 <= Date.now()) return null;
  return payload;
}

export function bearerFromHeader(req) {
  const header = req.headers.authorization;
  if (typeof header !== 'string') return '';
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1].trim() : '';
}

/** 解析 Bearer Token 并加载最新用户记录（封禁状态即时生效） */
export async function resolveUser(req) {
  const token = bearerFromHeader(req);
  if (!token) return null;
  const payload = verifyToken(token);
  if (!payload) return null;
  const row = await one(
    `SELECT id, username, display_name, email, role, status, avatar_url,
            level, exp, total_exp, gold, checkin_streak, total_checkins,
            created_at, last_login_at
       FROM users WHERE id = $1`,
    [payload.sub]
  );
  if (!row) return null;
  if (row.status === 'banned') {
    throw banned();
  }
  return row;
}

export async function requireUser(ctx) {
  if (!ctx.user) throw unauthorized();
  if (ctx.user.status === 'banned') throw banned();
  return ctx.user;
}

export async function requireAdmin(ctx) {
  const user = await requireUser(ctx);
  if (user.role !== 'admin') throw unauthorized('需要管理员权限');
  return user;
}