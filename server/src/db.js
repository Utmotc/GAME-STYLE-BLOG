import pg from 'pg';
import { config } from './config.js';

const { Pool, types } = pg;

// DATE (OID 1082) 直接以 YYYY-MM-DD 字符串返回，避免时区偏移
types.setTypeParser(1082, (value) => value);
// BIGINT (OID 20) 以字符串返回，超出 JS 安全整数范围时也不丢精度
types.setTypeParser(20, (value) => value);

export const pool = new Pool({
  connectionString: config.databaseUrl,
  max: 10,
  idleTimeoutMillis: 20_000,
  connectionTimeoutMillis: 8_000,
  application_name: 'yanbian-api',
});

pool.on('error', (err) => {
  console.error('[yanbian-api] PostgreSQL pool error:', err.message);
});

export function query(text, params) {
  return pool.query(text, params);
}

export async function one(text, params) {
  const res = await pool.query(text, params);
  return res.rows[0] ?? null;
}

export async function many(text, params) {
  const res = await pool.query(text, params);
  return res.rows;
}

/** 事务包装：回调内的 client 必须使用同一个连接 */
export async function withTx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      /* ignore rollback failure */
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function closePool() {
  await pool.end();
}