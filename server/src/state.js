import { one, many } from './db.js';
import { config } from './config.js';

const TZ = config.timezone;

const formatDate = (value) => {
  if (!value) return '';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
};

/**
 * 从 10 张核心表实时装配前端所需的 SaveState。
 * 金币 / 等级 / 签到 / 打卡 / 点赞 / 解锁均来自数据库，前端无法凭空伪造。
 */
export async function buildSaveState(userId) {
  const user = await one(
    `SELECT id, username, display_name, level, exp, gold
       FROM users WHERE id = $1`,
    [userId]
  );
  if (!user) return null;

  const [cosmetics, checkins, checked, likes, unlocks, goldTx] = await Promise.all([
    one(`SELECT * FROM user_cosmetics_state WHERE user_id = $1`, [userId]),
    many(
      `SELECT to_char(checkin_date, 'YYYY-MM-DD') AS ymd
         FROM daily_checkins WHERE user_id = $1 ORDER BY checkin_date ASC`,
      [userId]
    ),
    many(
      `SELECT pc.post_slug, p.boss_id
         FROM post_checkins pc
         JOIN posts p ON p.id = pc.post_id
        WHERE pc.user_id = $1
        ORDER BY pc.created_at ASC`,
      [userId]
    ),
    many(`SELECT post_slug FROM post_likes WHERE user_id = $1`, [userId]),
    many(`SELECT unlock_type, item_key FROM user_unlocks WHERE user_id = $1`, [userId]),
    many(
      `SELECT id, amount, balance_after, reason,
              to_char(created_at AT TIME ZONE $2, 'YYYY-MM-DD HH24:MI') AS time
         FROM gold_transactions
        WHERE user_id = $1
        ORDER BY created_at DESC, id DESC
        LIMIT 20`,
      [userId, TZ]
    ),
  ]);

  const unlockedFeatures = unlocks.filter((u) => u.unlock_type === 'feature').map((u) => u.item_key);
  const unlockedCosmetics = unlocks
    .filter((u) => u.unlock_type === 'cosmetic')
    .map((u) => u.item_key);
  const checkedProjects = checked.map((c) => c.post_slug);

  const activeTheme = cosmetics?.active_special_theme || '';
  const activeWeather = cosmetics?.active_weather_fx || '';
  const activeCursor = cosmetics?.active_cursor_skin || '';
  const activeFrame = cosmetics?.active_avatar_frame ? 'frame-crown' : '';

  return {
    username: user.username,
    displayName: user.display_name,
    level: user.level,
    exp: user.exp,
    hp: cosmetics?.hp ?? 100,
    maxHp: cosmetics?.max_hp ?? 100,
    mp: cosmetics?.mp ?? 60,
    maxMp: cosmetics?.max_mp ?? 60,
    gold: user.gold,
    inventory: cosmetics?.inventory_items ?? [],
    equipped: cosmetics?.equipped_slots ?? { weapon: '', armor: '', relic: '', pet: '' },
    openedChests: cosmetics?.opened_chests ?? [],
    completedQuests: checkedProjects,
    defeatedBosses: Array.from(new Set(checked.map((c) => c.boss_id))),
    checkinDates: checkins.map((c) => c.ymd),
    checkedProjects,
    unlockedFeatures,
    unlockedCosmetics,
    activeCosmetics: {
      theme: unlockedCosmetics.includes(activeTheme) ? activeTheme : '',
      weather: unlockedCosmetics.includes(activeWeather) ? activeWeather : '',
      cursor: unlockedCosmetics.includes(activeCursor) ? activeCursor : '',
      frame: activeFrame,
    },
    goldHistory: goldTx.map((t) => ({
      id: `glog-${t.id}`,
      amount: t.amount,
      balanceAfter: t.balance_after,
      reason: t.reason,
      time: t.time,
    })),
    likedProjects: likes.map((l) => l.post_slug),
    customTitle: cosmetics?.custom_title || '',
    achievements: cosmetics?.achievements ?? [],
    theme: cosmetics?.preferred_base_theme === 'dark' ? 'dark' : 'light',
    soundOn: true,
    bgmOn: false,
    crtOn: false,
    pettedCatCount: cosmetics?.petted_cat_count ?? 0,
  };
}

export function serializeUser(userRow, state) {
  return {
    username: userRow.username,
    displayName: userRow.display_name,
    email: userRow.email,
    role: userRow.role,
    status: userRow.status,
    createdAt: formatDate(userRow.created_at),
    avatarUrl: userRow.avatar_url || '/assets/avatar.svg',
    save: state,
  };
}

/** posts 行 → 前端 ProjectMeta */
export function serializePost(row, { withBody = false } = {}) {
  const post = {
    slug: row.slug,
    contentType: row.content_type,
    questId: row.quest_id,
    questType: row.quest_type,
    title: row.title,
    description: row.description,
    category: row.category,
    rank: row.rank,
    areaCn: row.area_cn,
    areaEn: row.area_en,
    expReward: row.exp_reward,
    goldReward: row.gold_reward,
    dropItem: row.drop_item_key,
    dropItemName: row.drop_item_name,
    bossId: row.boss_id,
    secret: row.is_secret,
    difficulty: row.difficulty,
    recLevel: row.rec_level,
    githubRepoUrl: row.github_repo_url,
    date: formatDate(row.published_at),
    likesCount: row.likes_count,
    checkinsCount: row.checkins_count,
    commentsCount: row.comments_count,
    isCustom: true,
  };
  if (withBody) post.body = row.body_markdown || '';
  return post;
}

export function serializeComment(row) {
  return {
    id: `cmt-${row.id}`,
    projectSlug: row.post_slug,
    username: row.username,
    displayName: row.display_name,
    userTitle: row.user_title_snapshot,
    moodTag: row.mood_tag,
    content: row.content,
    createdAt: row.created_at_text || formatDate(row.created_at),
  };
}

const stripCommentId = (raw) => String(raw || '').replace(/^cmt-/, '');

export function commentIdOf(raw) {
  const id = stripCommentId(raw);
  return /^\d+$/.test(id) ? Number(id) : null;
}

export async function getSiteConfigRow() {
  return one(`SELECT * FROM site_configs WHERE id = 1`);
}

export function serializeSiteConfig(row) {
  return {
    name: row.site_name,
    subtitle: row.subtitle,
    author: row.author_name,
    role: row.author_role,
    location: row.location,
    github: row.github_url,
    tagline: row.tagline,
    description: row.description,
    bio: row.author_bio,
    now: Array.isArray(row.now_items) ? row.now_items : [],
    updatedAt: row.updated_at,
  };
}

const SITE_FIELD_MAP = {
  name: { column: 'site_name', max: 64 },
  subtitle: { column: 'subtitle', max: 128 },
  author: { column: 'author_name', max: 64 },
  role: { column: 'author_role', max: 128 },
  location: { column: 'location', max: 128 },
  github: { column: 'github_url', max: 255 },
  tagline: { column: 'tagline', max: 255 },
  description: { column: 'description', max: 20000 },
  bio: { column: 'author_bio', max: 20000 },
};

export async function updateSiteConfig(patch) {
  const sets = [];
  const params = [];
  for (const [key, meta] of Object.entries(SITE_FIELD_MAP)) {
    if (patch[key] === undefined) continue;
    params.push(String(patch[key]).slice(0, meta.max));
    sets.push(`${meta.column} = $${params.length}`);
  }
  if (patch.now !== undefined) {
    if (!Array.isArray(patch.now)) {
      throw new Error('now 必须是数组');
    }
    const items = patch.now
      .filter((item) => item && typeof item === 'object')
      .slice(0, 20)
      .map((item) => ({
        key: String(item.key ?? '').slice(0, 64),
        value: String(item.value ?? '').slice(0, 255),
        ...(item.tag ? { tag: String(item.tag).slice(0, 32) } : {}),
      }));
    params.push(JSON.stringify(items));
    sets.push(`now_items = $${params.length}::jsonb`);
  }
  if (sets.length) {
    sets.push('updated_at = NOW()');
    await one(`UPDATE site_configs SET ${sets.join(', ')} WHERE id = 1 RETURNING id`, params);
  }
  return serializeSiteConfig(await getSiteConfigRow());
}