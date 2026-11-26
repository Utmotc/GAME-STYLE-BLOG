import { withTx, many, one } from '../db.js';
import { requireAdmin } from '../auth.js';
import { config } from '../config.js';
import { AVAILABLE_TITLES, SITE_FEATURES, findItem } from '../catalog.js';
import { badRequest, notFound, CODE } from '../http.js';
import {
  buildSaveState,
  serializeComment,
  serializePost,
  serializeUser,
} from '../state.js';
import {
  changeGold,
  computeStreak,
  dailyCheckinReward,
  ensureCosmeticsRow,
  grantExp,
  lockUser,
} from '../economy.js';

async function todayYmd(client) {
  const { rows } = await client.query(
    `SELECT to_char((now() AT TIME ZONE $1)::date, 'YYYY-MM-DD') AS today`,
    [config.timezone]
  );
  return rows[0].today;
}

const toInt = (value, fallback = 0, min = 0, max = 1_000_000) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
};

function postPayload(body) {
  const slug = String(body.slug || '').trim();
  if (!/^[a-z0-9_-]{2,128}$/.test(slug)) {
    throw badRequest('slug 需为 2~128 位小写字母、数字、下划线或短横线');
  }
  const title = String(body.title || '').trim();
  if (!title || title.length > 200) throw badRequest('标题长度需为 1~200 字符');
  const description = String(body.description || '').trim().slice(0, 500);
  if (!description) throw badRequest('请填写项目/文章摘要');
  const contentType = body.contentType === 'article' ? 'article' : 'project';
  const rank = ['S', 'A', 'B'].includes(body.rank) ? body.rank : 'A';
  const questType = ['MAIN QUEST', 'SIDE QUEST', 'LORE QUEST', 'CRAFT QUEST', 'SECRET BOSS'].includes(
    body.questType
  )
    ? body.questType
    : 'MAIN QUEST';
  return {
    slug,
    content_type: contentType,
    quest_id: String(body.questId || 'Q-01').slice(0, 16),
    quest_type: questType,
    title,
    description,
    body_markdown: String(body.body || body.body_markdown || ''),
    category: String(body.category || '开源工坊').slice(0, 64),
    rank,
    difficulty: toInt(body.difficulty ?? body.stars, 3, 1, 5),
    rec_level: toInt(body.recLevel, 1, 1, 99),
    area_cn: String(body.areaCn || '开源桌面工坊').slice(0, 64),
    area_en: String(body.areaEn || 'WORKSHOP').slice(0, 64),
    boss_id: String(body.bossId || 'feature-creep').slice(0, 64),
    exp_reward: toInt(body.expReward, 120, 0, 10000),
    gold_reward: toInt(body.goldReward, 50, 0, 10000),
    drop_item_key: String(body.dropItem || 'rune-reducer').slice(0, 64),
    drop_item_name: String(body.dropItemName || '开源徽章').slice(0, 64),
    is_secret: Boolean(body.secret ?? body.isSecret),
    is_published: body.published === undefined ? true : Boolean(body.published),
    github_repo_url: body.githubRepoUrl ? String(body.githubRepoUrl).slice(0, 255) : null,
    published_at: /^\d{4}-\d{2}-\d{2}$/.test(String(body.date || '')) ? body.date : null,
  };
}

export default function registerAdminRoutes(router) {
  // 仪表盘 ------------------------------------------------------------------
  router.get('/api/v1/admin/dashboard', async (ctx) => {
    await requireAdmin(ctx);
    const tz = config.timezone;
    const [totals, sevenDay, hotPosts, recentComments] = await Promise.all([
      one(
        `SELECT
           (SELECT count(*)::int FROM users) AS users,
           (SELECT count(*)::int FROM users WHERE status = 'active') AS active_users,
           (SELECT count(*)::int FROM users WHERE status = 'banned') AS banned_users,
           (SELECT count(*)::int FROM posts WHERE is_published) AS posts,
           (SELECT count(*)::int FROM post_comments WHERE status = 'visible') AS comments,
           (SELECT count(*)::int FROM daily_checkins) AS checkins_total,
           (SELECT count(*)::int FROM daily_checkins WHERE checkin_date = (now() AT TIME ZONE $1)::date) AS checkins_today,
           (SELECT count(*)::int FROM post_checkins) AS post_checkins_total,
           (SELECT count(*)::int FROM post_likes) AS likes_total,
           (SELECT coalesce(sum(amount), 0)::int FROM gold_transactions WHERE amount > 0) AS gold_earned,
           (SELECT coalesce(sum(-amount), 0)::int FROM gold_transactions WHERE amount < 0) AS gold_spent`,
        [tz]
      ),
      many(
        `SELECT to_char(d, 'MM-DD') AS label, to_char(d, 'YYYY-MM-DD') AS ymd,
                (SELECT count(*)::int FROM daily_checkins dc WHERE dc.checkin_date = d::date) AS count
           FROM generate_series((now() AT TIME ZONE $1)::date - 6, (now() AT TIME ZONE $1)::date, interval '1 day') AS d
          ORDER BY d ASC`,
        [tz]
      ),
      many(
        `SELECT slug, title, content_type, likes_count, checkins_count, comments_count
           FROM posts WHERE is_published
          ORDER BY checkins_count DESC, likes_count DESC, id ASC
          LIMIT 8`
      ),
      many(
        `SELECT c.id, c.post_slug, c.content, c.status, c.mood_tag,
                to_char(c.created_at AT TIME ZONE $1, 'YYYY-MM-DD HH24:MI') AS created_at,
                u.username, u.display_name
           FROM post_comments c JOIN users u ON u.id = c.user_id
          ORDER BY c.created_at DESC LIMIT 5`,
        [tz]
      ),
    ]);

    return {
      code: CODE.OK,
      message: 'OK',
      data: {
        totals,
        sevenDayCheckins: sevenDay,
        hotPosts: hotPosts.map((p) => ({
          slug: p.slug,
          title: p.title,
          contentType: p.content_type,
          likesCount: p.likes_count,
          checkinsCount: p.checkins_count,
          commentsCount: p.comments_count,
        })),
        recentComments: recentComments.map((c) => ({
          id: `cmt-${c.id}`,
          projectSlug: c.post_slug,
          username: c.username,
          displayName: c.display_name,
          content: c.content,
          status: c.status,
          moodTag: c.mood_tag,
          createdAt: c.created_at,
        })),
      },
    };
  });

  // 用户列表 ----------------------------------------------------------------
  router.get('/api/v1/admin/users', async (ctx) => {
    await requireAdmin(ctx);
    const rows = await many(
      `SELECT u.id, u.username, u.display_name, u.email, u.role, u.status, u.level, u.exp,
              u.total_exp, u.gold, u.checkin_streak, u.total_checkins,
              to_char(u.created_at, 'YYYY-MM-DD') AS created_at,
              to_char(u.last_login_at AT TIME ZONE $1, 'YYYY-MM-DD HH24:MI') AS last_login_at,
              (SELECT coalesce(jsonb_agg(to_char(checkin_date, 'YYYY-MM-DD') ORDER BY checkin_date), '[]'::jsonb)
                 FROM daily_checkins dc WHERE dc.user_id = u.id) AS checkin_dates,
              (SELECT coalesce(jsonb_agg(post_slug ORDER BY created_at), '[]'::jsonb)
                 FROM post_checkins pc WHERE pc.user_id = u.id) AS checked_projects,
              (SELECT coalesce(jsonb_agg(item_key), '[]'::jsonb)
                 FROM user_unlocks un WHERE un.user_id = u.id AND un.unlock_type = 'feature') AS unlocked_features,
              (SELECT coalesce(jsonb_agg(item_key), '[]'::jsonb)
                 FROM user_unlocks un WHERE un.user_id = u.id AND un.unlock_type = 'cosmetic') AS unlocked_cosmetics,
              (SELECT custom_title FROM user_cosmetics_state s WHERE s.user_id = u.id) AS custom_title
         FROM users u
        ORDER BY u.id ASC`,
      [config.timezone]
    );
    return {
      code: CODE.OK,
      message: 'OK',
      data: rows.map((u) => ({
        username: u.username,
        displayName: u.display_name,
        email: u.email,
        role: u.role,
        status: u.status,
        level: u.level,
        exp: u.exp,
        gold: u.gold,
        checkinStreak: u.checkin_streak,
        totalCheckins: u.total_checkins,
        createdAt: u.created_at,
        lastLoginAt: u.last_login_at,
        checkinDates: u.checkin_dates,
        checkedProjects: u.checked_projects,
        unlockedFeatures: u.unlocked_features,
        unlockedCosmetics: u.unlocked_cosmetics,
        customTitle: u.custom_title || '',
      })),
    };
  });

  // 单用户管理 --------------------------------------------------------------
  router.patch('/api/v1/admin/users/:username', async (ctx) => {
    const admin = await requireAdmin(ctx);
    const username = String(ctx.params.username).toLowerCase();
    const body = ctx.body || {};
    const action =
      body.action ||
      (body.grantGold !== undefined
        ? 'grantGold'
        : body.unlockAllFeatures
          ? 'unlockAllFeatures'
          : body.status
            ? 'status'
            : body.toggleTodayCheckin !== undefined
              ? 'toggleTodayCheckin'
              : body.resetProjectCheckins
                ? 'resetProjectCheckins'
                : body.grantItem
                  ? 'grantItem'
                  : body.setGold !== undefined
                    ? 'setGold'
                    : body.role
                      ? 'setRole'
                      : '');

    const target = await one(
      `SELECT id, username, display_name, email, role, status, level, exp, gold, created_at
         FROM users WHERE lower(username) = lower($1)`,
      [username]
    );
    if (!target) throw notFound('用户不存在');

    await withTx(async (client) => {
      await lockUser(client, target.id);
      switch (action) {
        case 'grantGold': {
          const amount = toInt(body.grantGold ?? body.amount, 100, 1, 100000);
          await changeGold(client, target.id, amount, {
            reason: body.reason || '管理员后台发放',
            refType: 'admin_grant',
            refId: admin.username,
          });
          break;
        }
        case 'setGold': {
          const amount = toInt(body.setGold, target.gold, 0, 1000000);
          const diff = amount - target.gold;
          if (diff !== 0) {
            await changeGold(client, target.id, diff, {
              reason: body.reason || '管理员调整金币余额',
              refType: 'admin_grant',
              refId: admin.username,
            });
          }
          break;
        }
        case 'unlockAllFeatures': {
          await ensureCosmeticsRow(client, target.id);
          for (const feature of SITE_FEATURES) {
            await client.query(
              `INSERT INTO user_unlocks (user_id, unlock_type, item_key, gold_cost)
               VALUES ($1, 'feature', $2, 0) ON CONFLICT DO NOTHING`,
              [target.id, feature.id]
            );
          }
          const cosmetic = await client.query(
            `SELECT custom_title FROM user_cosmetics_state WHERE user_id = $1`,
            [target.id]
          );
          if (!cosmetic.rows[0]?.custom_title) {
            await client.query(
              `UPDATE user_cosmetics_state SET custom_title = $2, updated_at = NOW() WHERE user_id = $1`,
              [target.id, AVAILABLE_TITLES[0]]
            );
          }
          break;
        }
        case 'status': {
          const status = body.status === 'banned' ? 'banned' : 'active';
          await client.query(`UPDATE users SET status = $2, updated_at = NOW() WHERE id = $1`, [
            target.id,
            status,
          ]);
          break;
        }
        case 'toggleTodayCheckin': {
          const today = await todayYmd(client);
          const existing = await client.query(
            `SELECT id FROM daily_checkins WHERE user_id = $1 AND checkin_date = $2::date`,
            [target.id, today]
          );
          if (existing.rowCount) {
            await client.query(`DELETE FROM daily_checkins WHERE id = $1`, [existing.rows[0].id]);
            await client.query(
              `UPDATE users SET total_checkins = GREATEST(0, total_checkins - 1) WHERE id = $1`,
              [target.id]
            );
          } else {
            const { rows } = await client.query(
              `SELECT to_char(checkin_date, 'YYYY-MM-DD') AS ymd FROM daily_checkins WHERE user_id = $1`,
              [target.id]
            );
            const streak = computeStreak([...rows.map((r) => r.ymd), today], today);
            const reward = dailyCheckinReward(streak);
            await client.query(
              `INSERT INTO daily_checkins
                 (user_id, checkin_date, is_makeup, source, exp_earned, gold_earned, streak_after)
               VALUES ($1, $2::date, FALSE, 'admin_manual', $3, $4, $5)`,
              [target.id, today, reward.exp, reward.gold, streak]
            );
            await changeGold(client, target.id, reward.gold, {
              reason: '管理员手动补签今日',
              refType: 'admin_checkin',
              refId: admin.username,
            });
            await grantExp(client, target.id, reward.exp, '管理员手动补签今日');
            await client.query(
              `UPDATE users SET checkin_streak = $2, total_checkins = total_checkins + 1 WHERE id = $1`,
              [target.id, streak]
            );
          }
          break;
        }
        case 'resetProjectCheckins': {
          const { rows } = await client.query(
            `SELECT post_id FROM post_checkins WHERE user_id = $1`,
            [target.id]
          );
          await client.query(`DELETE FROM post_checkins WHERE user_id = $1`, [target.id]);
          for (const row of rows) {
            await client.query(
              `UPDATE posts SET checkins_count = GREATEST(0, checkins_count - 1) WHERE id = $1`,
              [row.post_id]
            );
          }
          break;
        }
        case 'grantItem': {
          const item = findItem(String(body.grantItem || body.itemId || ''));
          if (!item) throw badRequest('道具不存在');
          await ensureCosmeticsRow(client, target.id);
          await client.query(
            `UPDATE user_cosmetics_state
                SET inventory_items = CASE
                      WHEN inventory_items @> to_jsonb($2::text) THEN inventory_items
                      ELSE inventory_items || to_jsonb($2::text)
                    END,
                    updated_at = NOW()
              WHERE user_id = $1`,
            [target.id, item.id]
          );
          break;
        }
        case 'setRole': {
          // 仅管理员可提升/降级其他账号；不能修改自己，且系统至少保留一名管理员
          const role = body.role === 'admin' ? 'admin' : 'user';
          if (String(target.id) === String(admin.id)) {
            throw badRequest('不能修改自己的账号角色');
          }
          if (target.role === 'admin' && role === 'user') {
            const { rows } = await client.query(
              `SELECT count(*)::int AS n FROM users WHERE role = 'admin'`
            );
            if ((rows[0]?.n ?? 0) <= 1) {
              throw badRequest('站点至少需要保留一名管理员，不能降级最后一位管理员');
            }
          }
          await client.query(`UPDATE users SET role = $2, updated_at = NOW() WHERE id = $1`, [
            target.id,
            role,
          ]);
          break;
        }
        default:
          throw badRequest('不支持的管理操作');
      }
    });

    const state = await buildSaveState(target.id);
    const updated = await one(
      `SELECT id, username, display_name, email, role, status, level, exp, gold, created_at
         FROM users WHERE id = $1`,
      [target.id]
    );
    return {
      code: CODE.OK,
      message: `已完成对 @${target.username} 的管理操作：${action}`,
      data: {
        user: serializeUser(updated, state),
        state,
      },
    };
  });

  // 内容管理 ----------------------------------------------------------------
  router.get('/api/v1/admin/posts', async (ctx) => {
    await requireAdmin(ctx);
    const rows = await many(`SELECT * FROM posts ORDER BY published_at DESC, id DESC`);
    return {
      code: CODE.OK,
      message: 'OK',
      data: rows.map((row) => serializePost(row, { withBody: true })),
    };
  });

  router.post('/api/v1/admin/posts', async (ctx) => {
    await requireAdmin(ctx);
    const payload = postPayload(ctx.body || {});
    const row = await one(
      `INSERT INTO posts
         (slug, content_type, quest_id, quest_type, title, description, body_markdown, category,
          rank, difficulty, rec_level, area_cn, area_en, boss_id, exp_reward, gold_reward,
          drop_item_key, drop_item_name, is_secret, is_published, github_repo_url, published_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,
               COALESCE($22::date, CURRENT_DATE))
       ON CONFLICT (slug) DO UPDATE SET
         content_type = EXCLUDED.content_type,
         quest_id = EXCLUDED.quest_id,
         quest_type = EXCLUDED.quest_type,
         title = EXCLUDED.title,
         description = EXCLUDED.description,
         body_markdown = EXCLUDED.body_markdown,
         category = EXCLUDED.category,
         rank = EXCLUDED.rank,
         difficulty = EXCLUDED.difficulty,
         rec_level = EXCLUDED.rec_level,
         area_cn = EXCLUDED.area_cn,
         area_en = EXCLUDED.area_en,
         boss_id = EXCLUDED.boss_id,
         exp_reward = EXCLUDED.exp_reward,
         gold_reward = EXCLUDED.gold_reward,
         drop_item_key = EXCLUDED.drop_item_key,
         drop_item_name = EXCLUDED.drop_item_name,
         is_secret = EXCLUDED.is_secret,
         is_published = EXCLUDED.is_published,
         github_repo_url = EXCLUDED.github_repo_url,
         published_at = EXCLUDED.published_at,
         updated_at = NOW()
       RETURNING *`,
      [
        payload.slug,
        payload.content_type,
        payload.quest_id,
        payload.quest_type,
        payload.title,
        payload.description,
        payload.body_markdown,
        payload.category,
        payload.rank,
        payload.difficulty,
        payload.rec_level,
        payload.area_cn,
        payload.area_en,
        payload.boss_id,
        payload.exp_reward,
        payload.gold_reward,
        payload.drop_item_key,
        payload.drop_item_name,
        payload.is_secret,
        payload.is_published,
        payload.github_repo_url,
        payload.published_at,
      ]
    );
    return {
      code: CODE.OK,
      message: '内容已保存并同步到前台',
      data: serializePost(row, { withBody: true }),
    };
  });

  router.put('/api/v1/admin/posts/:slug', async (ctx) => {
    await requireAdmin(ctx);
    const existing = await one(`SELECT * FROM posts WHERE slug = $1`, [ctx.params.slug]);
    if (!existing) throw notFound('内容不存在');
    const merged = { ...serializePost(existing, { withBody: true }), ...ctx.body, slug: existing.slug };
    const payload = postPayload(merged);
    const row = await one(
      `UPDATE posts SET
         content_type = $2, quest_id = $3, quest_type = $4, title = $5, description = $6,
         body_markdown = $7, category = $8, rank = $9, difficulty = $10, rec_level = $11,
         area_cn = $12, area_en = $13, boss_id = $14, exp_reward = $15, gold_reward = $16,
         drop_item_key = $17, drop_item_name = $18, is_secret = $19, is_published = $20,
         github_repo_url = $21, published_at = COALESCE($22::date, published_at), updated_at = NOW()
       WHERE slug = $1 RETURNING *`,
      [
        payload.slug,
        payload.content_type,
        payload.quest_id,
        payload.quest_type,
        payload.title,
        payload.description,
        payload.body_markdown,
        payload.category,
        payload.rank,
        payload.difficulty,
        payload.rec_level,
        payload.area_cn,
        payload.area_en,
        payload.boss_id,
        payload.exp_reward,
        payload.gold_reward,
        payload.drop_item_key,
        payload.drop_item_name,
        payload.is_secret,
        payload.is_published,
        payload.github_repo_url,
        payload.published_at,
      ]
    );
    return { code: CODE.OK, message: '内容已更新', data: serializePost(row, { withBody: true }) };
  });

  router.delete('/api/v1/admin/posts/:slug', async (ctx) => {
    await requireAdmin(ctx);
    const deleted = await one(`DELETE FROM posts WHERE slug = $1 RETURNING slug`, [
      ctx.params.slug,
    ]);
    if (!deleted) throw notFound('内容不存在');
    return { code: CODE.OK, message: '内容已删除', data: { deleted: true, slug: deleted.slug } };
  });

  // 评论管理 ----------------------------------------------------------------
  router.get('/api/v1/admin/comments', async (ctx) => {
    await requireAdmin(ctx);
    const rows = await many(
      `SELECT c.id, c.post_slug, c.mood_tag, c.content, c.status, c.user_title_snapshot,
              to_char(c.created_at AT TIME ZONE $1, 'YYYY-MM-DD HH24:MI') AS created_at_text,
              c.created_at, u.username, u.display_name
         FROM post_comments c JOIN users u ON u.id = c.user_id
        ORDER BY c.created_at DESC, c.id DESC
        LIMIT 500`,
      [config.timezone]
    );
    return {
      code: CODE.OK,
      message: 'OK',
      data: rows.map((row) => ({ ...serializeComment(row), status: row.status })),
    };
  });

  // 全站数据导出 ------------------------------------------------------------
  router.get('/api/v1/admin/export', async (ctx) => {
    await requireAdmin(ctx);
    const [users, posts, comments, site] = await Promise.all([
      many(`SELECT * FROM users ORDER BY id`),
      many(`SELECT * FROM posts ORDER BY id`),
      many(
        `SELECT c.*, u.username, u.display_name
           FROM post_comments c JOIN users u ON u.id = c.user_id
          ORDER BY c.id`
      ),
      one(`SELECT * FROM site_configs WHERE id = 1`),
    ]);
    return {
      code: CODE.OK,
      message: 'OK',
      data: {
        generatedAt: new Date().toISOString(),
        users: users.map((u) => ({
          username: u.username,
          displayName: u.display_name,
          email: u.email,
          role: u.role,
          status: u.status,
          level: u.level,
          exp: u.exp,
          gold: u.gold,
          createdAt: u.created_at,
        })),
        posts: posts.map((p) => serializePost(p, { withBody: true })),
        comments: comments.map((c) => serializeComment(c)),
        siteConfig: site,
      },
    };
  });
}