import { withTx, one } from '../db.js';
import { config } from '../config.js';
import { hashPassword, verifyPassword, signToken, requireUser } from '../auth.js';
import { badRequest, conflict, rateLimited, allowRequest, clientIp, CODE, ApiError } from '../http.js';
import { buildSaveState, serializeUser } from '../state.js';
import { ECONOMY } from '../catalog.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const USERNAME_RE = /^[a-z0-9_-]{3,20}$/;

const normalizeUsername = (input) => String(input || '').trim().toLowerCase();

export default function registerAuthRoutes(router) {
  router.post(
    '/api/v1/auth/register',
    async (ctx) => {
      if (!allowRequest(ctx.ip, config.rateLimit.register)) throw rateLimited('注册过于频繁，请稍后再试');
      const username = normalizeUsername(ctx.body.username);
      const displayName = String(ctx.body.displayName || ctx.body.display_name || '').trim();
      let email = String(ctx.body.email || '').trim().toLowerCase();
      const password = String(ctx.body.password || '');

      if (!USERNAME_RE.test(username)) {
        throw badRequest('用户名需为 3~20 位小写字母、数字、下划线或短横线');
      }
      if (!displayName || displayName.length > 32) {
        throw badRequest('昵称长度需为 1~32 个字符');
      }
      if (email && !EMAIL_RE.test(email)) throw badRequest('邮箱格式不正确');
      if (!email) email = `${username}@pixel.local`;
      if (password.length < 6 || password.length > 72) {
        throw badRequest('密码长度需为 6~72 位');
      }

      const passwordHash = await hashPassword(password);

      const result = await withTx(async (client) => {
        const exists = await client.query(
          `SELECT 1 FROM users WHERE lower(username) = $1 OR lower(email) = $2`,
          [username, email]
        );
        if (exists.rowCount) throw conflict('该用户名或邮箱已被注册');

        const inserted = await client.query(
          `INSERT INTO users (username, display_name, email, password_hash, role, gold, total_exp)
           VALUES ($1, $2, $3, $4, 'user', $5, 0)
           RETURNING id, username, display_name, email, role, status, avatar_url,
                     level, exp, total_exp, gold, created_at`,
          [username, displayName, email, passwordHash, ECONOMY.registerGold]
        );
        const user = inserted.rows[0];
        await client.query(`INSERT INTO user_cosmetics_state (user_id) VALUES ($1)`, [user.id]);
        await client.query(
          `INSERT INTO gold_transactions (user_id, amount, balance_after, reason, ref_type)
           VALUES ($1, $2, $2, $3, 'register')`,
          [user.id, ECONOMY.registerGold, '注册通行证初始赠送']
        );
        return user;
      });

      const state = await buildSaveState(result.id);
      const token = signToken(result);
      return {
        code: CODE.OK,
        message: `注册成功，已赠送 ${ECONOMY.registerGold} 初始金币`,
        data: { token, user: serializeUser(result, state), state },
      };
    },
    { rateLimitIp: true }
  );

  router.post('/api/v1/auth/login', async (ctx) => {
    if (!allowRequest(`login:${ctx.ip}`, config.rateLimit.login)) {
      throw rateLimited('登录尝试过于频繁，请 1 分钟后再试');
    }
    const identifier = String(ctx.body.username || ctx.body.email || '').trim().toLowerCase();
    const password = String(ctx.body.password || '');
    if (!identifier || !password) throw badRequest('请输入账号与密码');

    const user = await one(
      `SELECT id, username, display_name, email, password_hash, role, status,
              avatar_url, level, exp, total_exp, gold, created_at
         FROM users
        WHERE lower(username) = $1 OR lower(email) = $1`,
      [identifier]
    );
    if (!user) throw new ApiError(CODE.UNAUTHORIZED, '账号不存在，请检查用户名或先注册新账号');
    if (user.status === 'banned') throw new ApiError(CODE.BANNED, '该账号已被管理员冻结，请联系站点管理员');

    const ok = await verifyPassword(password, user.password_hash);
    if (!ok) throw new ApiError(CODE.UNAUTHORIZED, '密码不正确，请重新输入');

    await one(`UPDATE users SET last_login_at = NOW() WHERE id = $1 RETURNING id`, [user.id]);

    const state = await buildSaveState(user.id);
    const token = signToken(user);
    return {
      code: CODE.OK,
      message: '登录成功',
      data: { token, user: serializeUser(user, state), state },
    };
  });

  router.get('/api/v1/auth/me', async (ctx) => {
    const user = await requireUser(ctx);
    const state = await buildSaveState(user.id);
    return {
      code: CODE.OK,
      message: 'OK',
      data: { user: serializeUser(user, state), state },
    };
  });

  // 修改登录密码（需登录，校验原密码） -------------------------------------
  router.post('/api/v1/account/change-password', async (ctx) => {
    const user = await requireUser(ctx);
    if (!allowRequest(`pwd:${user.id}`, { windowMs: 10 * 60_000, max: 5 })) {
      throw rateLimited('修改密码过于频繁，请 10 分钟后再试');
    }
    const oldPassword = String(ctx.body.oldPassword || '');
    const newPassword = String(ctx.body.newPassword || '');
    if (!oldPassword || !newPassword) throw badRequest('请输入原密码与新密码');
    if (newPassword.length < 6 || newPassword.length > 72) {
      throw badRequest('新密码长度需为 6~72 位');
    }
    if (newPassword === oldPassword) throw badRequest('新密码不能与原密码相同');

    const row = await one(`SELECT password_hash FROM users WHERE id = $1`, [user.id]);
    if (!row) throw unauthorized();
    const matches = await verifyPassword(oldPassword, row.password_hash);
    if (!matches) throw badRequest('原密码不正确');

    const passwordHash = await hashPassword(newPassword);
    await one(
      `UPDATE users SET password_hash = $2, updated_at = NOW() WHERE id = $1 RETURNING id`,
      [user.id, passwordHash]
    );

    return {
      code: CODE.OK,
      message: '密码修改成功，请牢记新密码',
      data: { changed: true, token: signToken(user) },
    };
  });

  router.get('/api/v1/auth/health', async () => ({
    code: CODE.OK,
    message: 'OK',
    data: { ok: true, time: new Date().toISOString() },
  }));
}

export { normalizeUsername, USERNAME_RE, clientIp, EMAIL_RE };