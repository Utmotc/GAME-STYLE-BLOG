import { withTx, many, one } from '../db.js';
import { requireUser } from '../auth.js';
import { config } from '../config.js';
import { badRequest, conflict, forbidden, notFound, rateLimited, allowRequest, CODE } from '../http.js';
import { buildSaveState, commentIdOf, serializeComment, serializePost } from '../state.js';
import { changeGold, grantExp, lockUser } from '../economy.js';
import { ECONOMY, MOOD_TAGS } from '../catalog.js';

const sanitizeComment = (raw) =>
  String(raw)
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .trim();

const publicPostRow = (row, userId) => ({
  ...serializePost(row),
  hasCheckedIn: Boolean(row.has_checked_in),
  hasLiked: Boolean(row.has_liked),
});

export default function registerPostRoutes(router) {
  // 全部点赞热度 / 我的点赞（必须注册在 /posts/:slug 之前） -------------------
  router.get('/api/v1/posts/likes', async (ctx) => {
    const [counts, mine] = await Promise.all([
      many(`SELECT slug, likes_count FROM posts WHERE is_published = TRUE`),
      ctx.user
        ? many(`SELECT post_slug FROM post_likes WHERE user_id = $1`, [ctx.user.id])
        : [],
    ]);
    const map = {};
    for (const row of counts) map[row.slug] = row.likes_count;
    return {
      code: CODE.OK,
      message: 'OK',
      data: { likes: map, liked: mine.map((r) => r.post_slug) },
    };
  });

  // 列表 --------------------------------------------------------------------
  router.get('/api/v1/posts', async (ctx) => {
    const userId = ctx.user?.id ?? 0;
    const params = [userId];
    const where = ['p.is_published = TRUE'];

    const contentType = String(ctx.query.get('contentType') || '').trim();
    if (contentType && ['project', 'article'].includes(contentType)) {
      params.push(contentType);
      where.push(`p.content_type = $${params.length}`);
    }
    const category = String(ctx.query.get('category') || '').trim();
    if (category && category !== 'all') {
      params.push(category);
      where.push(`p.category = $${params.length}`);
    }

    const rows = await many(
      `SELECT p.*,
              EXISTS (SELECT 1 FROM post_checkins pc WHERE pc.post_id = p.id AND pc.user_id = $1) AS has_checked_in,
              EXISTS (SELECT 1 FROM post_likes pl WHERE pl.post_id = p.id AND pl.user_id = $1) AS has_liked
         FROM posts p
        WHERE ${where.join(' AND ')}
        ORDER BY p.published_at DESC, p.id DESC`,
      params
    );

    return {
      code: CODE.OK,
      message: 'OK',
      data: rows.map((row) => publicPostRow(row, userId)),
    };
  });

  // 单篇详情 ----------------------------------------------------------------
  router.get('/api/v1/posts/:slug', async (ctx) => {
    const userId = ctx.user?.id ?? 0;
    const row = await one(
      `SELECT p.*,
              EXISTS (SELECT 1 FROM post_checkins pc WHERE pc.post_id = p.id AND pc.user_id = $1) AS has_checked_in,
              EXISTS (SELECT 1 FROM post_likes pl WHERE pl.post_id = p.id AND pl.user_id = $1) AS has_liked
         FROM posts p
        WHERE p.slug = $2 AND p.is_published = TRUE`,
      [userId, ctx.params.slug]
    );
    if (!row) throw notFound('项目或文章不存在');
    return {
      code: CODE.OK,
      message: 'OK',
      data: { ...serializePost(row, { withBody: true }), hasCheckedIn: Boolean(row.has_checked_in), hasLiked: Boolean(row.has_liked) },
    };
  });

  // 项目永久打卡 ------------------------------------------------------------
  router.post('/api/v1/posts/:slug/checkin', async (ctx) => {
    const user = await requireUser(ctx);
    const mode = String(ctx.body.mode || 'direct');
    if (!['direct', 'boss_battle'].includes(mode)) throw badRequest('打卡模式不合法');

    const outcome = await withTx(async (client) => {
      await lockUser(client, user.id);
      const { rows } = await client.query(
        `SELECT * FROM posts WHERE slug = $1 AND is_published = TRUE`,
        [ctx.params.slug]
      );
      const post = rows[0];
      if (!post) throw notFound('项目或文章不存在');

      const existing = await client.query(
        `SELECT 1 FROM post_checkins WHERE user_id = $1 AND post_id = $2`,
        [user.id, post.id]
      );
      if (existing.rowCount) {
        throw conflict('该仓库项目你已完成永久打卡（每账号限 1 次）');
      }

      await client.query(
        `INSERT INTO post_checkins
           (user_id, post_id, post_slug, checkin_mode, exp_earned, gold_earned, drop_item_name)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [user.id, post.id, post.slug, mode, post.exp_reward, post.gold_reward, post.drop_item_name]
      );
      const gold = await changeGold(client, user.id, post.gold_reward, {
        reason: `项目打卡：${post.title.split('：')[0]}`,
        refType: 'post_checkin',
        refId: post.slug,
      });
      const expResult = await grantExp(client, user.id, post.exp_reward, `项目打卡：${post.slug}`);

      await client.query(
        `UPDATE posts SET checkins_count = checkins_count + 1, updated_at = NOW() WHERE id = $1`,
        [post.id]
      );

      if (post.drop_item_key) {
        await client.query(
          `UPDATE user_cosmetics_state
              SET inventory_items = CASE
                    WHEN inventory_items @> to_jsonb($2::text) THEN inventory_items
                    ELSE inventory_items || to_jsonb($2::text)
                  END,
                  updated_at = NOW()
            WHERE user_id = $1`,
          [user.id, post.drop_item_key]
        );
      }

      return {
        slug: post.slug,
        expEarned: post.exp_reward,
        goldEarned: post.gold_reward,
        dropItemName: post.drop_item_name,
        gold,
        level: expResult.level,
        exp: expResult.exp,
      };
    });

    const state = await buildSaveState(user.id);
    return {
      code: CODE.OK,
      message: '项目永久打卡完成',
      data: {
        ...outcome,
        gold: state.gold,
        level: state.level,
        exp: state.exp,
        checkedProjects: state.checkedProjects,
        state,
      },
    };
  });

  // 点赞 / 取消点赞 ---------------------------------------------------------
  router.post('/api/v1/posts/:slug/like', async (ctx) => {
    const user = await requireUser(ctx);
    if (!allowRequest(`like:${user.id}`, { windowMs: 5000, max: 20 })) {
      throw rateLimited('点赞过于频繁，请稍后再试');
    }

    const outcome = await withTx(async (client) => {
      await lockUser(client, user.id);
      const feature = await client.query(
        `SELECT 1 FROM user_unlocks
          WHERE user_id = $1 AND unlock_type = 'feature' AND item_key = 'like-feature'`,
        [user.id]
      );
      if (!feature.rowCount) {
        throw forbidden('项目点赞功能尚未解锁，请先消耗 30 金币永久解锁【👍 项目点赞权限】');
      }

      const { rows } = await client.query(
        `SELECT * FROM posts WHERE slug = $1 AND is_published = TRUE`,
        [ctx.params.slug]
      );
      const post = rows[0];
      if (!post) throw notFound('项目或文章不存在');

      const liked = await client.query(
        `SELECT id FROM post_likes WHERE user_id = $1 AND post_id = $2`,
        [user.id, post.id]
      );

      if (liked.rowCount) {
        await client.query(`DELETE FROM post_likes WHERE id = $1`, [liked.rows[0].id]);
        const updated = await client.query(
          `UPDATE posts SET likes_count = GREATEST(0, likes_count - 1) WHERE id = $1 RETURNING likes_count`,
          [post.id]
        );
        return { slug: post.slug, liked: false, count: updated.rows[0].likes_count, exp: 0 };
      }

      await client.query(
        `INSERT INTO post_likes (user_id, post_id, post_slug) VALUES ($1, $2, $3)`,
        [user.id, post.id, post.slug]
      );
      const updated = await client.query(
        `UPDATE posts SET likes_count = likes_count + 1 WHERE id = $1 RETURNING likes_count`,
        [post.id]
      );
      const expResult = await grantExp(client, user.id, ECONOMY.likeExp, '为开源项目点赞助威');
      return {
        slug: post.slug,
        liked: true,
        count: updated.rows[0].likes_count,
        exp: expResult.amount,
      };
    });

    return {
      code: CODE.OK,
      message: outcome.liked ? '点赞成功' : '已取消点赞',
      data: {
        slug: outcome.slug,
        liked: outcome.liked,
        count: outcome.count,
        likesCount: outcome.count,
      },
    };
  });

  // 评论列表 ----------------------------------------------------------------
  router.get('/api/v1/posts/:slug/comments', async (ctx) => {
    const slug = ctx.params.slug;
    const rows = await many(
      `SELECT c.id, c.post_slug, c.mood_tag, c.content, c.user_title_snapshot,
              c.created_at,
              to_char(c.created_at AT TIME ZONE $2, 'YYYY-MM-DD HH24:MI') AS created_at_text,
              u.username, u.display_name
         FROM post_comments c
         JOIN users u ON u.id = c.user_id
        WHERE c.post_slug = $1 AND c.status = 'visible'
        ORDER BY c.created_at DESC, c.id DESC`,
      [slug, config.timezone]
    );
    return { code: CODE.OK, message: 'OK', data: rows.map(serializeComment) };
  });

  // 发表评论 ----------------------------------------------------------------
  router.post('/api/v1/posts/:slug/comments', async (ctx) => {
    const user = await requireUser(ctx);
    if (!allowRequest(`comment:${user.id}`, config.rateLimit.comment)) {
      throw rateLimited('操作太频繁，请稍后再试（每分钟最多 3 条评论）');
    }
    if (!limitCommentLength(ctx.body.content)) throw badRequest('评论内容需为 1~300 字');

    const content = sanitizeComment(ctx.body.content);
    if (!content) throw badRequest('请输入评论内容');
    if (content.length > 300) throw badRequest('评论内容请控制在 300 字以内');

    const moodTag = MOOD_TAGS.includes(ctx.body.moodTag)
      ? ctx.body.moodTag
      : MOOD_TAGS[0];

    const created = await withTx(async (client) => {
      await lockUser(client, user.id);
      const feature = await client.query(
        `SELECT 1 FROM user_unlocks
          WHERE user_id = $1 AND unlock_type = 'feature' AND item_key = 'comment-feature'`,
        [user.id]
      );
      if (!feature.rowCount) {
        throw forbidden('请先消耗 50 金币永久解锁【💬 项目评论与像素留言板权限】');
      }
      const { rows } = await client.query(
        `SELECT * FROM posts WHERE slug = $1 AND is_published = TRUE`,
        [ctx.params.slug]
      );
      const post = rows[0];
      if (!post) throw notFound('项目或文章不存在');

      const cosmetic = await client.query(
        `SELECT custom_title FROM user_cosmetics_state WHERE user_id = $1`,
        [user.id]
      );
      const title =
        cosmetic.rows[0]?.custom_title ||
        `等级 ${String(user.level).padStart(2, '0')} 探索者`;

      const inserted = await client.query(
        `INSERT INTO post_comments
           (post_id, post_slug, user_id, user_title_snapshot, mood_tag, content)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, post_slug, mood_tag, content, user_title_snapshot, created_at`,
        [post.id, post.slug, user.id, title, moodTag, content]
      );
      await client.query(
        `UPDATE posts SET comments_count = comments_count + 1, updated_at = NOW() WHERE id = $1`,
        [post.id]
      );
      await grantExp(client, user.id, ECONOMY.commentExp, '发表项目技术评论');
      return {
        ...inserted.rows[0],
        username: user.username,
        display_name: user.display_name,
        created_at_text: null,
      };
    });

    const row = await one(
      `SELECT c.id, c.post_slug, c.mood_tag, c.content, c.user_title_snapshot, c.created_at,
              to_char(c.created_at AT TIME ZONE $2, 'YYYY-MM-DD HH24:MI') AS created_at_text,
              u.username, u.display_name
         FROM post_comments c JOIN users u ON u.id = c.user_id
        WHERE c.id = $1`,
      [created.id, config.timezone]
    );

    const state = await buildSaveState(user.id);
    return {
      code: CODE.OK,
      message: '像素评论发表成功，获得 +20 经验',
      data: { ...serializeComment(row), state },
    };
  });

  // 删除评论（作者本人或管理员） --------------------------------------------
  router.delete('/api/v1/comments/:id', async (ctx) => {
    const user = await requireUser(ctx);
    const commentId = commentIdOf(ctx.params.id);
    if (!commentId) throw badRequest('评论 ID 不合法');

    const result = await withTx(async (client) => {
      const { rows } = await client.query(
        `SELECT * FROM post_comments WHERE id = $1 FOR UPDATE`,
        [commentId]
      );
      const comment = rows[0];
      if (!comment || comment.status !== 'visible') throw notFound('评论不存在或已删除');
      if (String(comment.user_id) !== String(user.id) && user.role !== 'admin') {
        throw forbidden('只能删除自己发表的评论');
      }
      await client.query(
        `UPDATE post_comments SET status = 'deleted' WHERE id = $1`,
        [commentId]
      );
      await client.query(
        `UPDATE posts SET comments_count = GREATEST(0, comments_count - 1) WHERE id = $1`,
        [comment.post_id]
      );
      return { deleted: true, id: commentId };
    });

    return { code: CODE.OK, message: '评论已删除', data: result };
  });
}

function limitCommentLength(raw) {
  const text = String(raw || '').trim();
  return text.length > 0 && text.length <= 300;
}