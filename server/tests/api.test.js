import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const serverRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.TEST_API_PORT || 3198);
const BASE = `http://127.0.0.1:${PORT}/api/v1`;
const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ||
  process.env.DATABASE_URL ||
  'postgres://yanbian:yanbian@127.0.0.1:55432/yanbian_test';

process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-0123456789abcdef0123456789abcdef';
process.env.PORT = String(PORT);
process.env.APP_TIMEZONE = 'Asia/Shanghai';
process.env.SEED_ADMIN_USERNAME = 'Utmotc';
process.env.SEED_ADMIN_PASSWORD = 'TestAdminPass123';
process.env.SEED_ADMIN_EMAIL = 'admin@example.com';
process.env.SEED_DEMO_USERNAME = '';
process.env.ALLOW_DB_RESET = 'true';
// 测试期间放宽除评论外的限流，避免用例互相干扰
process.env.RATE_REGISTER_MAX = '100';
process.env.RATE_LOGIN_MAX = '100';
process.env.RATE_CHECKIN_MAX = '100';
process.env.RATE_UNLOCK_MAX = '100';
process.env.RATE_COMMENT_MAX = '3';

let child = null;

async function request(method, path, { token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, body: json };
}

async function waitForHealth(timeoutMs = 20_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${BASE}/health`);
      if (res.ok) return;
    } catch {
      /* retry */
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('API 服务未能在规定时间内启动');
}

const addDays = (ymd, days) => {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
    dt.getUTCDate()
  ).padStart(2, '0')}`;
};

let adminToken = '';
let aliceToken = '';
let aliceUsername = `alice_${Date.now().toString(36).slice(-5)}`;
const state = {};

before(async () => {
  const { applySchema } = await import('../src/migrate.js');
  const { runSeed } = await import('../src/seed.js');
  const { closePool } = await import('../src/db.js');
  await applySchema({ reset: true });
  await runSeed({ quiet: true });
  await closePool();

  child = spawn(process.execPath, ['src/server.js'], {
    cwd: serverRoot,
    env: { ...process.env, NODE_ENV: 'test' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', (chunk) => process.stdout.write(`[api] ${chunk}`));
  child.stderr.on('data', (chunk) => process.stderr.write(`[api:err] ${chunk}`));
  await waitForHealth();
});

after(async () => {
  if (child) {
    child.kill('SIGTERM');
    await new Promise((r) => setTimeout(r, 500));
    if (!child.killed) child.kill('SIGKILL');
  }
});

test('健康检查与站点配置可以匿名读取', async () => {
  const health = await request('GET', '/health');
  assert.equal(health.status, 200);
  assert.equal(health.body.code, 0);

  const site = await request('GET', '/site/config');
  assert.equal(site.status, 200);
  assert.equal(site.body.data.name, 'UTMOTC 开源工坊');
  assert.ok(Array.isArray(site.body.data.now));
  assert.ok(site.body.data.now.length >= 3);
});

test('内容列表与详情返回完整字段与正文', async () => {
  const list = await request('GET', '/posts');
  assert.equal(list.status, 200);
  assert.equal(list.body.data.length, 3);
  const slugs = list.body.data.map((p) => p.slug).sort();
  assert.deepEqual(slugs, ['anr-studio', 'dsh-balance-card', 'loginccitnet']);

  const detail = await request('GET', '/posts/anr-studio');
  assert.equal(detail.status, 200);
  assert.ok(detail.body.data.body.includes('ANR'));
  assert.equal(detail.body.data.likesCount, 42);

  const filtered = await request('GET', '/posts?contentType=article');
  assert.equal(filtered.body.data.length, 0);

  const missing = await request('GET', '/posts/does-not-exist');
  assert.equal(missing.status, 404);
  assert.equal(missing.body.code, 40401);
});

test('注册校验、赠送金币与登录鉴权', async () => {
  const badName = await request('POST', '/auth/register', {
    body: { username: 'A', displayName: 'x', email: 'a@b.com', password: 'secret123' },
  });
  assert.equal(badName.status, 400);
  assert.equal(badName.body.code, 40001);

  const shortPwd = await request('POST', '/auth/register', {
    body: { username: 'shortpwd', displayName: 'x', email: 'short@b.com', password: '123' },
  });
  assert.equal(shortPwd.status, 400);

  const ok = await request('POST', '/auth/register', {
    body: {
      username: aliceUsername,
      displayName: '爱丽丝',
      email: `${aliceUsername}@example.com`,
      password: 'secret123',
    },
  });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal(ok.body.code, 0);
  assert.ok(ok.body.data.token);
  assert.equal(ok.body.data.state.gold, 100);
  assert.equal(ok.body.data.state.goldHistory[0].amount, 100);
  assert.equal(ok.body.data.state.level, 1);
  aliceToken = ok.body.data.token;

  const dup = await request('POST', '/auth/register', {
    body: {
      username: aliceUsername,
      displayName: '爱丽丝',
      email: `alt-${aliceUsername}@example.com`,
      password: 'secret123',
    },
  });
  assert.equal(dup.status, 409);
  assert.equal(dup.body.code, 40901);

  const wrongPwd = await request('POST', '/auth/login', {
    body: { username: aliceUsername, password: 'wrong-password' },
  });
  assert.equal(wrongPwd.status, 401);
  assert.equal(wrongPwd.body.code, 40101);

  const me = await request('GET', '/auth/me', { token: aliceToken });
  assert.equal(me.status, 200);
  assert.equal(me.body.data.user.username, aliceUsername);
  assert.equal(me.body.data.state.gold, 100);

  const anonymous = await request('GET', '/auth/me');
  assert.equal(anonymous.status, 401);

  const adminLogin = await request('POST', '/auth/login', {
    body: { username: 'Utmotc', password: 'TestAdminPass123' },
  });
  assert.equal(adminLogin.status, 200);
  assert.equal(adminLogin.body.data.user.role, 'admin');
  assert.equal(adminLogin.body.data.user.username, 'Utmotc');
  assert.equal(adminLogin.body.data.user.displayName, 'Utmotc');
  assert.equal(adminLogin.body.data.user.email, 'admin@example.com');
  adminToken = adminLogin.body.data.token;

  // 用户名大小写不敏感：输入小写同样可以登录作者账号
  const adminLower = await request('POST', '/auth/login', {
    body: { username: 'utmotc', password: 'TestAdminPass123' },
  });
  assert.equal(adminLower.status, 200);
  assert.equal(adminLower.body.data.user.username, 'Utmotc');
});

test('不再预置任何演示/体验账号，注册可留空邮箱', async () => {
  // 旧的演示账号必须无法登录
  const demo = await request('POST', '/auth/login', {
    body: { username: 'reader01', password: '123456' },
  });
  assert.equal(demo.status, 401);
  assert.equal(demo.body.code, 40101);

  const nomailName = `nomail_${Date.now().toString(36).slice(-5)}`;
  const nomail = await request('POST', '/auth/register', {
    body: { username: nomailName, displayName: '无邮箱用户', password: 'secret123' },
  });
  assert.equal(nomail.status, 200, JSON.stringify(nomail.body));
  assert.ok(nomail.body.data.user.email.endsWith('@pixel.local'));
  assert.equal(nomail.body.data.user.role, 'user');
});

test('JWT 被篡改时拒绝访问', async () => {
  const tampered = `${aliceToken.slice(0, -3)}abc`;
  const res = await request('GET', '/auth/me', { token: tampered });
  assert.equal(res.status, 401);
  assert.equal(res.body.code, 40101);
});

test('每日签到：奖励、连续天数与重复签到拦截', async () => {
  const first = await request('POST', '/checkins/daily', {
    token: aliceToken,
    body: { source: '签到面板打卡' },
  });
  assert.equal(first.status, 200, JSON.stringify(first.body));
  assert.equal(first.body.data.streak, 1);
  assert.equal(first.body.data.goldEarned, 35);
  assert.equal(first.body.data.expEarned, 60);
  assert.equal(first.body.data.gold, 135);
  assert.equal(first.body.data.level, 1);
  assert.equal(first.body.data.exp, 60);
  state.today = first.body.data.today;
  assert.deepEqual(first.body.data.checkinDates, [state.today]);

  const again = await request('POST', '/checkins/daily', {
    token: aliceToken,
    body: { source: '签到面板打卡' },
  });
  assert.equal(again.status, 409);
  assert.equal(again.body.code, 40901);
});

test('补签：需要先解锁特权，且只能补过去日期', async () => {
  const denied = await request('POST', '/checkins/makeup', {
    token: aliceToken,
    body: { date: addDays(state.today, -1) },
  });
  assert.equal(denied.status, 403);
  assert.equal(denied.body.code, 40301);

  const unlock = await request('POST', '/shop/features/unlock', {
    token: aliceToken,
    body: { featureId: 'makeup-checkin' },
  });
  assert.equal(unlock.status, 200);
  assert.equal(unlock.body.data.state.gold, 95);

  const makeupDate = addDays(state.today, -2);
  const madeUp = await request('POST', '/checkins/makeup', {
    token: aliceToken,
    body: { date: makeupDate },
  });
  assert.equal(madeUp.status, 200, JSON.stringify(madeUp.body));
  assert.equal(madeUp.body.data.goldCost, 15);
  assert.equal(madeUp.body.data.expEarned, 40);
  assert.equal(madeUp.body.data.gold, 80);
  assert.ok(madeUp.body.data.checkinDates.includes(makeupDate));

  const future = await request('POST', '/checkins/makeup', {
    token: aliceToken,
    body: { date: addDays(state.today, 1) },
  });
  assert.equal(future.status, 400);
  assert.equal(future.body.code, 40001);
});

test('项目永久打卡：发放奖励且每账号每项目限一次', async () => {
  const first = await request('POST', '/posts/dsh-balance-card/checkin', {
    token: aliceToken,
    body: { mode: 'boss_battle' },
  });
  assert.equal(first.status, 200, JSON.stringify(first.body));
  assert.equal(first.body.data.expEarned, 120);
  assert.equal(first.body.data.goldEarned, 50);
  assert.deepEqual(first.body.data.checkedProjects, ['dsh-balance-card']);
  assert.equal(first.body.data.gold, 130);
  assert.ok(first.body.data.state.inventory.includes('sage-bookmark'));

  const again = await request('POST', '/posts/dsh-balance-card/checkin', {
    token: aliceToken,
    body: {},
  });
  assert.equal(again.status, 409);
  assert.equal(again.body.code, 40901);
});

test('点赞：未解锁拒绝、解锁后计数增减与取消', async () => {
  const denied = await request('POST', '/posts/anr-studio/like', { token: aliceToken, body: {} });
  assert.equal(denied.status, 403);
  assert.equal(denied.body.code, 40301);

  const unlock = await request('POST', '/shop/features/unlock', {
    token: aliceToken,
    body: { featureId: 'like-feature' },
  });
  assert.equal(unlock.status, 200);
  assert.equal(unlock.body.data.gold, 100);

  const before = await request('GET', '/posts/anr-studio');
  const beforeCount = before.body.data.likesCount;

  const liked = await request('POST', '/posts/anr-studio/like', { token: aliceToken, body: {} });
  assert.equal(liked.status, 200);
  assert.equal(liked.body.data.liked, true);
  assert.equal(liked.body.data.count, beforeCount + 1);

  const unliked = await request('POST', '/posts/anr-studio/like', { token: aliceToken, body: {} });
  assert.equal(unliked.status, 200);
  assert.equal(unliked.body.data.liked, false);
  assert.equal(unliked.body.data.count, beforeCount);

  await request('POST', '/posts/anr-studio/like', { token: aliceToken, body: {} });
});

test('评论：未解锁拒绝、XSS 转义、本人删除与管理员删除', async () => {
  const denied = await request('POST', '/posts/anr-studio/comments', {
    token: aliceToken,
    body: { content: '未解锁测试', moodTag: '💡 思路清奇' },
  });
  assert.equal(denied.status, 403);

  const unlock = await request('POST', '/shop/features/unlock', {
    token: aliceToken,
    body: { featureId: 'comment-feature' },
  });
  assert.equal(unlock.status, 200);
  assert.equal(unlock.body.data.gold, 50);

  const created = await request('POST', '/posts/anr-studio/comments', {
    token: aliceToken,
    body: { content: '自测评论 <script>alert(1)</script> & 好评', moodTag: '🎨 像素美学' },
  });
  assert.equal(created.status, 200, JSON.stringify(created.body));
  const commentId = created.body.data.id;
  assert.match(commentId, /^cmt-\d+$/);
  assert.ok(created.body.data.content.includes('&lt;script&gt;'));
  assert.ok(!created.body.data.content.includes('<script>'));
  assert.match(created.body.data.userTitle, /^等级 \d{2} 探索者$/);

  const second = await request('POST', '/posts/anr-studio/comments', {
    token: aliceToken,
    body: { content: '第二条评论', moodTag: '💡 思路清奇' },
  });
  assert.equal(second.status, 200, JSON.stringify(second.body));

  const ownDelete = await request('DELETE', `/comments/${second.body.data.id}`, {
    token: aliceToken,
  });
  assert.equal(ownDelete.status, 200);

  const list = await request('GET', '/posts/anr-studio/comments');
  assert.ok(list.body.data.length >= 1);
  assert.ok(list.body.data.some((c) => c.id === commentId));
  assert.ok(!list.body.data.some((c) => c.id === second.body.data.id));

  const adminDelete = await request('DELETE', `/comments/${commentId}`, { token: adminToken });
  assert.equal(adminDelete.status, 200);

  const again = await request('DELETE', `/comments/${commentId}`, { token: aliceToken });
  assert.equal(again.status, 404);
});

test('评论限流：同一账号每分钟最多 3 条', async () => {
  const spamName = `spam_${Date.now().toString(36).slice(-5)}`;
  const reg = await request('POST', '/auth/register', {
    body: {
      username: spamName,
      displayName: '刷屏测试',
      email: `${spamName}@example.com`,
      password: 'secret123',
    },
  });
  assert.equal(reg.status, 200);
  const token = reg.body.data.token;
  await request('PATCH', `/admin/users/${spamName}`, {
    token: adminToken,
    body: { action: 'grantGold', amount: 200 },
  });
  const unlock = await request('POST', '/shop/features/unlock', {
    token,
    body: { featureId: 'comment-feature' },
  });
  assert.equal(unlock.status, 200);

  const results = [];
  for (let i = 0; i < 4; i += 1) {
    results.push(
      await request('POST', '/posts/anr-studio/comments', {
        token,
        body: { content: `限流测试第 ${i + 1} 条`, moodTag: '💡 思路清奇' },
      })
    );
  }
  assert.deepEqual(
    results.map((r) => r.status),
    [200, 200, 200, 429]
  );
  assert.equal(results[3].body.code, 42901);
});

test('商铺：主题道具扣费、开关互斥与余额不足', async () => {
  const buy = await request('POST', '/shop/cosmetics/toggle', {
    token: aliceToken,
    body: { propId: 'theme-gameboy' },
  });
  assert.equal(buy.status, 200, JSON.stringify(buy.body));
  assert.equal(buy.body.data.unlocked, true);
  assert.equal(buy.body.data.active, true);
  assert.equal(buy.body.data.state.activeCosmetics.theme, 'theme-gameboy');
  assert.equal(buy.body.data.state.gold, 5);

  const off = await request('POST', '/shop/cosmetics/toggle', {
    token: aliceToken,
    body: { propId: 'theme-gameboy' },
  });
  assert.equal(off.status, 200);
  assert.equal(off.body.data.active, false);
  assert.equal(off.body.data.state.activeCosmetics.theme, '');

  const on = await request('POST', '/shop/cosmetics/toggle', {
    token: aliceToken,
    body: { propId: 'theme-gameboy' },
  });
  assert.equal(on.body.data.active, true);

  const poor = await request('POST', '/shop/cosmetics/toggle', {
    token: aliceToken,
    body: { propId: 'theme-cyber' },
  });
  assert.equal(poor.status, 422);
  assert.equal(poor.body.code, 42201);
});

test('头衔：未解锁拒绝，解锁后可切换与清空', async () => {
  const denied = await request('PUT', '/shop/titles/select', {
    token: aliceToken,
    body: { title: '💎 开源赞助人' },
  });
  assert.equal(denied.status, 403);

  await request('PATCH', `/admin/users/${aliceUsername}`, {
    token: adminToken,
    body: { action: 'grantGold', amount: 500 },
  });
  const unlock = await request('POST', '/shop/features/unlock', {
    token: aliceToken,
    body: { featureId: 'title-badge' },
  });
  assert.equal(unlock.status, 200);
  assert.equal(unlock.body.data.customTitle, '💎 开源赞助人');

  const changed = await request('PUT', '/shop/titles/select', {
    token: aliceToken,
    body: { title: '⚡ 开源先锋' },
  });
  assert.equal(changed.status, 200);
  assert.equal(changed.body.data.customTitle, '⚡ 开源先锋');

  const cleared = await request('PUT', '/shop/titles/select', {
    token: aliceToken,
    body: { title: '' },
  });
  assert.equal(cleared.status, 200);
  assert.equal(cleared.body.data.customTitle, '');
});

test('金币流水按时间倒序返回并可限制条数', async () => {
  const logs = await request('GET', '/account/gold-logs?limit=5', { token: aliceToken });
  assert.equal(logs.status, 200);
  assert.equal(logs.body.data.logs.length, 5);
  const times = logs.body.data.logs.map((l) => l.time);
  const sorted = [...times].sort().reverse();
  assert.deepEqual(times, sorted);
  const first = logs.body.data.logs[0];
  assert.ok(first.reason.length > 0);
});

test('后台接口：非管理员拒绝，管理员可查看仪表盘与用户', async () => {
  const denied = await request('GET', '/admin/dashboard', { token: aliceToken });
  assert.equal(denied.status, 401);

  const dashboard = await request('GET', '/admin/dashboard', { token: adminToken });
  assert.equal(dashboard.status, 200);
  assert.ok(dashboard.body.data.totals.users >= 3);
  assert.equal(dashboard.body.data.sevenDayCheckins.length, 7);
  assert.ok(Array.isArray(dashboard.body.data.hotPosts));

  const users = await request('GET', '/admin/users', { token: adminToken });
  assert.equal(users.status, 200);
  const alice = users.body.data.find((u) => u.username === aliceUsername);
  assert.ok(alice, '用户列表应包含新注册账号');
  assert.ok(alice.checkinDates.length >= 2);
  assert.ok(alice.checkedProjects.includes('dsh-balance-card'));
});

test('后台用户管理：发放金币、封禁与解封即时生效', async () => {
  const grant = await request('PATCH', `/admin/users/${aliceUsername}`, {
    token: adminToken,
    body: { action: 'grantGold', amount: 250 },
  });
  assert.equal(grant.status, 200);
  assert.equal(grant.body.data.state.gold >= 250, true);

  const ban = await request('PATCH', `/admin/users/${aliceUsername}`, {
    token: adminToken,
    body: { action: 'status', status: 'banned' },
  });
  assert.equal(ban.status, 200);

  const blocked = await request('GET', '/auth/me', { token: aliceToken });
  assert.equal(blocked.status, 403);
  assert.equal(blocked.body.code, 40302);

  const relogin = await request('POST', '/auth/login', {
    body: { username: aliceUsername, password: 'secret123' },
  });
  assert.equal(relogin.status, 403);
  assert.equal(relogin.body.code, 40302);

  const unban = await request('PATCH', `/admin/users/${aliceUsername}`, {
    token: adminToken,
    body: { action: 'status', status: 'active' },
  });
  assert.equal(unban.status, 200);

  const restored = await request('GET', '/auth/me', { token: aliceToken });
  assert.equal(restored.status, 200);

  // 管理员可以把普通账号提升为管理员，也可以再降级
  const promote = await request('PATCH', `/admin/users/${aliceUsername}`, {
    token: adminToken,
    body: { action: 'setRole', role: 'admin' },
  });
  assert.equal(promote.status, 200, JSON.stringify(promote.body));
  assert.equal(promote.body.data.user.role, 'admin');

  const aliceAdminAccess = await request('GET', '/admin/dashboard', { token: aliceToken });
  assert.equal(aliceAdminAccess.status, 200);

  const selfDemote = await request('PATCH', '/admin/users/Utmotc', {
    token: adminToken,
    body: { action: 'setRole', role: 'user' },
  });
  assert.equal(selfDemote.status, 400);
  assert.equal(selfDemote.body.code, 40001);

  const demote = await request('PATCH', `/admin/users/${aliceUsername}`, {
    token: adminToken,
    body: { action: 'setRole', role: 'user' },
  });
  assert.equal(demote.status, 200);
  assert.equal(demote.body.data.user.role, 'user');

  const aliceNoAdmin = await request('GET', '/admin/dashboard', { token: aliceToken });
  assert.equal(aliceNoAdmin.status, 401);
});

test('后台内容 CRUD：新建、编辑、前台可见、删除', async () => {
  const slug = `test-article-${Date.now().toString(36).slice(-4)}`;
  const created = await request('POST', '/admin/posts', {
    token: adminToken,
    body: {
      slug,
      contentType: 'article',
      questId: 'A-09',
      title: '后台自测文章：Rust 与 Tauri 的边界',
      category: '技术随笔',
      rank: 'A',
      areaCn: '开源谷书斋',
      expReward: 100,
      goldReward: 40,
      dropItemName: '测试书签',
      secret: false,
      description: '用于验证后台发布与前台联动的测试文章。',
      body: '## 一、背景\n\n这是后台创建的测试正文。',
    },
  });
  assert.equal(created.status, 200, JSON.stringify(created.body));
  assert.equal(created.body.data.slug, slug);

  const list = await request('GET', '/posts?contentType=article');
  assert.ok(list.body.data.some((p) => p.slug === slug));

  const updated = await request('PUT', `/admin/posts/${slug}`, {
    token: adminToken,
    body: { title: '后台自测文章（已编辑）' },
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.data.title, '后台自测文章（已编辑）');

  const removed = await request('DELETE', `/admin/posts/${slug}`, { token: adminToken });
  assert.equal(removed.status, 200);
  assert.equal(removed.body.data.deleted, true);

  const gone = await request('GET', `/posts/${slug}`);
  assert.equal(gone.status, 404);
});

test('站点配置：管理员保存后公开接口立即生效', async () => {
  const updated = await request('PUT', '/admin/site/config', {
    token: adminToken,
    body: { tagline: '自动化测试标语 · Pixel Forever', location: '测试城市' },
  });
  assert.equal(updated.status, 200, JSON.stringify(updated.body));
  assert.equal(updated.body.data.tagline, '自动化测试标语 · Pixel Forever');

  const pub = await request('GET', '/site/config');
  assert.equal(pub.body.data.tagline, '自动化测试标语 · Pixel Forever');
  assert.equal(pub.body.data.location, '测试城市');

  await request('PUT', '/admin/site/config', {
    token: adminToken,
    body: {
      tagline: '把想法做成能跑起来的小工具，把仓库写成可以慢慢读的章节。',
      location: 'GitHub · 在线',
    },
  });

  const denied = await request('PUT', '/admin/site/config', {
    token: aliceToken,
    body: { tagline: 'x' },
  });
  assert.equal(denied.status, 401);
});

test('地图宝箱与道具：单次开启、余额校验', async () => {
  const first = await request('POST', '/game/chests/chest-2/open', { token: aliceToken, body: {} });
  assert.equal(first.status, 200, JSON.stringify(first.body));
  assert.ok(first.body.data.state.openedChests.includes('chest-2'));

  const again = await request('POST', '/game/chests/chest-2/open', {
    token: aliceToken,
    body: {},
  });
  assert.equal(again.status, 409);

  const unknown = await request('POST', '/game/chests/chest-999/open', {
    token: aliceToken,
    body: {},
  });
  assert.equal(unknown.status, 404);

  const poorName = `poor_${Date.now().toString(36).slice(-5)}`;
  const poorReg = await request('POST', '/auth/register', {
    body: {
      username: poorName,
      displayName: '穷光蛋',
      email: `${poorName}@example.com`,
      password: 'secret123',
    },
  });
  assert.equal(poorReg.status, 200);
  const poor = await request('POST', '/game/items/ring-infinite/buy', {
    token: poorReg.body.data.token,
    body: {},
  });
  assert.equal(poor.status, 422);
  assert.equal(poor.body.code, 42201);
});

test('后台审计导出包含核心数据', async () => {
  const exported = await request('GET', '/admin/export', { token: adminToken });
  assert.equal(exported.status, 200);
  assert.ok(exported.body.data.users.length >= 3);
  assert.equal(exported.body.data.posts.length, 3);
  assert.ok(exported.body.data.siteConfig);
});

test('签到日历与金流在后台审计数据中保持一致', async () => {
  const users = await request('GET', '/admin/users', { token: adminToken });
  const alice = users.body.data.find((u) => u.username === aliceUsername);
  assert.ok(alice.checkinDates.includes(state.today));
  assert.equal(alice.status, 'active');
});

test('修改密码：原密码错误/过短/相同均拒绝，成功后新密码生效', async () => {
  const wrong = await request('POST', '/account/change-password', {
    token: aliceToken,
    body: { oldPassword: 'wrong-password', newPassword: 'brandNew123' },
  });
  assert.equal(wrong.status, 400);
  assert.equal(wrong.body.code, 40001);

  const shortNew = await request('POST', '/account/change-password', {
    token: aliceToken,
    body: { oldPassword: 'secret123', newPassword: '12345' },
  });
  assert.equal(shortNew.status, 400);

  const same = await request('POST', '/account/change-password', {
    token: aliceToken,
    body: { oldPassword: 'secret123', newPassword: 'secret123' },
  });
  assert.equal(same.status, 400);

  const ok = await request('POST', '/account/change-password', {
    token: aliceToken,
    body: { oldPassword: 'secret123', newPassword: 'brandNew123' },
  });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal(ok.body.data.changed, true);
  assert.ok(typeof ok.body.data.token === 'string' && ok.body.data.token.length > 20);

  const oldLogin = await request('POST', '/auth/login', {
    body: { username: aliceUsername, password: 'secret123' },
  });
  assert.equal(oldLogin.status, 401);

  const newLogin = await request('POST', '/auth/login', {
    body: { username: aliceUsername, password: 'brandNew123' },
  });
  assert.equal(newLogin.status, 200);

  const me = await request('GET', '/auth/me', { token: aliceToken });
  assert.equal(me.status, 200);
});