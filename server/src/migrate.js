import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool, closePool } from './db.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const schemaPath = resolve(__dirname, '../sql/schema.sql');

/** 应用 schema；reset=true 时先清空 public schema（仅测试/初始化使用） */
export async function applySchema({ reset = false } = {}) {
  if (reset) {
    if (process.env.ALLOW_DB_RESET !== 'true') {
      throw new Error('拒绝执行 reset：请显式设置 ALLOW_DB_RESET=true');
    }
    await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  }
  const sql = readFileSync(schemaPath, 'utf8');
  await pool.query(sql);
  return schemaPath;
}

const isMain =
  process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const reset = process.argv.includes('--reset');
  applySchema({ reset })
    .then(async (path) => {
      console.log('[migrate] schema applied:', path, reset ? '(reset)' : '');
      await closePool();
    })
    .catch(async (err) => {
      console.error('[migrate] failed:', err.message);
      try {
        await closePool();
      } catch {
        /* ignore */
      }
      process.exit(1);
    });
}