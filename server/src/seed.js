import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { withTx, one, closePool } from './db.js';
import { config } from './config.js';
import { hashPassword } from './auth.js';
import { AVAILABLE_TITLES, SITE_FEATURES, UI_COSMETICS } from './catalog.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const seedPath = resolve(__dirname, '../seed/posts.json');

const seed = JSON.parse(readFileSync(seedPath, 'utf8'));

async function seedPosts(client) {
  for (const post of seed.posts) {
    await client.query(
      `INSERT INTO posts
         (slug, content_type, quest_id, quest_type, title, description, body_markdown, category,
          rank, difficulty, rec_level, area_cn, area_en, boss_id, exp_reward, gold_reward,
          drop_item_key, drop_item_name, is_secret, is_published, github_repo_url,
          likes_count, checkins_count, published_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,TRUE,$20,
               $21,$22,COALESCE($23::date, CURRENT_DATE))
       ON CONFLICT (slug) DO NOTHING`,
      [
        post.slug,
        post.contentType,
        post.questId,
        post.questType,
        post.title,
        post.description,
        post.body,
        post.category,
        post.rank,
        post.difficulty,
        post.recLevel,
        post.areaCn,
        post.areaEn,
        post.bossId,
        post.expReward,
        post.goldReward,
        post.dropItem,
        post.dropItemName,
        post.secret,
        post.githubRepoUrl,
        post.likesCount,
        post.checkinsCount,
        post.date || null,
      ]
    );
  }
}

async function seedSiteConfig(client) {
  const current = await client.query(`SELECT * FROM site_configs WHERE id = 1`);
  const row = current.rows[0];
  if (!row || row.tagline) return false;
  const site = seed.site;
  await client.query(
    `UPDATE site_configs
        SET site_name = $1, subtitle = $2, author_name = $3, author_role = $4,
            location = $5, github_url = $6, tagline = $7, description = $8,
            author_bio = $9, now_items = $10::jsonb, updated_at = NOW()
      WHERE id = 1`,
    [
      site.name,
      site.subtitle,
      site.author,
      site.role,
      site.location,
      site.github,
      site.tagline,
      site.description,
      site.bio,
      JSON.stringify(site.now || []),
    ]
  );
  return true;
}

async function seedAccounts(client) {
  const count = await client.query(`SELECT count(*)::int AS n FROM users`);
  if (count.rows[0].n > 0) return false;

  const adminPasswordHash = await hashPassword(config.adminPassword);

  const admin = await client.query(
    `INSERT INTO users (username, display_name, email, password_hash, role, gold, level, exp, total_exp,
                        checkin_streak, total_checkins, created_at)
     VALUES ($1, $1, $2, $3, 'admin', 360, 6, 120, 420, 2, 2, NOW() - interval '30 days')
     RETURNING id`,
    [config.adminUsername, config.adminEmail, adminPasswordHash]
  );
  const adminId = admin.rows[0].id;

  await client.query(
    `INSERT INTO user_cosmetics_state
       (user_id, custom_title, active_weather_fx, active_cursor_skin, active_avatar_frame,
        hp, max_hp, mp, max_mp, inventory_items, equipped_slots, achievements)
     VALUES ($1, $2, 'fx-fireflies', 'cursor-sword', TRUE,
             200, 200, 110, 110,
             '["mech-blade","coffee-elixir","cat-bit","rune-reducer","sage-bookmark"]'::jsonb,
             '{"weapon":"mech-blade","armor":"","relic":"rune-reducer","pet":"cat-bit"}'::jsonb,
             '["anr-studio","dsh-balance","three-repos","first-step","cat-lover"]'::jsonb)`,
    [adminId, AVAILABLE_TITLES[2]]
  );

  for (const feature of SITE_FEATURES) {
    await client.query(
      `INSERT INTO user_unlocks (user_id, unlock_type, item_key, gold_cost)
       VALUES ($1, 'feature', $2, 0) ON CONFLICT DO NOTHING`,
      [adminId, feature.id]
    );
  }
  for (const cosmetic of UI_COSMETICS) {
    await client.query(
      `INSERT INTO user_unlocks (user_id, unlock_type, item_key, gold_cost)
       VALUES ($1, 'cosmetic', $2, 0) ON CONFLICT DO NOTHING`,
      [adminId, cosmetic.id]
    );
  }

  await client.query(
    `INSERT INTO gold_transactions (user_id, amount, balance_after, reason, ref_type)
     VALUES ($1, 360, 360, '初始化管理员账号金币', 'admin_grant')`,
    [adminId]
  );

  if (config.demoUsername) {
    // 默认关闭：项目不再创建任何演示/体验账号，玩家只能通过注册页自行注册。
    const demo = await client.query(
      `INSERT INTO users (username, display_name, email, password_hash, role, gold, level, exp, total_exp,
                          created_at)
       VALUES ($1, '介绍账号', $2, $3, 'user', 160, 2, 60, 160, NOW() - interval '13 days')
       RETURNING id`,
      [config.demoUsername, `${config.demoUsername}@example.com`, await hashPassword(config.demoPassword)]
    );
    await client.query(
      `INSERT INTO user_cosmetics_state (user_id, inventory_items, equipped_slots)
       VALUES ($1, '["mech-blade","coffee-elixir","cat-bit"]'::jsonb,
               '{"weapon":"mech-blade","armor":"","relic":"","pet":"cat-bit"}'::jsonb)`,
      [demo.rows[0].id]
    );
  }

  return true;
}

async function seedComments(client) {
  const count = await client.query(`SELECT count(*)::int AS n FROM post_comments`);
  if (count.rows[0].n > 0) return false;

  for (const comment of seed.comments || []) {
    const post = await client.query(`SELECT id FROM posts WHERE slug = $1`, [comment.slug]);
    if (!post.rowCount) continue;
    const user = await client.query(
      `SELECT id, display_name FROM users WHERE lower(username) = lower($1)`,
      [comment.username]
    );
    if (!user.rowCount) continue;
    await client.query(
      `INSERT INTO post_comments
         (post_id, post_slug, user_id, user_title_snapshot, mood_tag, content, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, ($7::timestamp AT TIME ZONE $8))`,
      [
        post.rows[0].id,
        comment.slug,
        user.rows[0].id,
        comment.userTitle,
        comment.moodTag,
        comment.content,
        comment.createdAt,
        config.timezone,
      ]
    );
    await client.query(`UPDATE posts SET comments_count = comments_count + 1 WHERE id = $1`, [
      post.rows[0].id,
    ]);
  }
  return true;
}

export async function runSeed({ quiet = false } = {}) {
  const summary = await withTx(async (client) => ({
    posts: await seedPosts(client).then(() => true),
    site: await seedSiteConfig(client),
    accounts: await seedAccounts(client),
    comments: await seedComments(client),
  }));
  if (!quiet) console.log('[seed] done:', summary);
  const stats = await one(
    `SELECT
       (SELECT count(*)::int FROM users) AS users,
       (SELECT count(*)::int FROM posts) AS posts,
       (SELECT count(*)::int FROM post_comments) AS comments,
       (SELECT count(*)::int FROM site_configs) AS site_configs`
  );
  if (!quiet) console.log('[seed] current rows:', stats);
  return { summary, stats };
}

const isMain =
  process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  runSeed()
    .then(() => closePool())
    .catch(async (err) => {
      console.error('[seed] failed:', err);
      try {
        await closePool();
      } catch {
        /* ignore */
      }
      process.exit(1);
    });
}