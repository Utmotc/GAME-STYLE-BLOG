import { unprocessable } from './http.js';
import { expForNextLevel, ECONOMY } from './catalog.js';

/** 行锁读取用户（必须在事务内调用） */
export async function lockUser(client, userId) {
  const { rows } = await client.query(
    `SELECT id, username, display_name, gold, level, exp
       FROM users WHERE id = $1 FOR UPDATE`,
    [userId]
  );
  if (!rows[0]) throw unprocessable('账号不存在');
  return rows[0];
}

/** 确保 user_cosmetics_state 行存在（注册时也会写入，这里做兜底） */
export async function ensureCosmeticsRow(client, userId) {
  await client.query(
    `INSERT INTO user_cosmetics_state (user_id) VALUES ($1)
     ON CONFLICT (user_id) DO NOTHING`,
    [userId]
  );
  const { rows } = await client.query(
    `SELECT * FROM user_cosmetics_state WHERE user_id = $1 FOR UPDATE`,
    [userId]
  );
  return rows[0];
}

/**
 * 变更金币并写入不可篡改的流水。
 * 扣减时使用 `gold + amount >= 0` 条件更新，天然防止余额被刷成负数。
 */
export async function changeGold(
  client,
  userId,
  amount,
  { reason, refType = 'system', refId = null }
) {
  const rounded = Math.round(amount);
  if (rounded === 0) {
    const current = await client.query('SELECT gold FROM users WHERE id = $1', [userId]);
    return current.rows[0]?.gold ?? 0;
  }
  const { rows } = await client.query(
    `UPDATE users
        SET gold = gold + $2, updated_at = NOW()
      WHERE id = $1 AND gold + $2 >= 0
      RETURNING gold`,
    [userId, rounded]
  );
  if (!rows[0]) throw unprocessable('金币余额不足');
  const balanceAfter = rows[0].gold;
  await client.query(
    `INSERT INTO gold_transactions (user_id, amount, balance_after, reason, ref_type, ref_id)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [userId, rounded, balanceAfter, reason, refType, refId]
  );
  return balanceAfter;
}

/**
 * 增加经验并处理升级（等级阈值与前端 expForNextLevel 完全一致）。
 * 升级时同步提升生命/法力上限并回满，与前端表现一致。
 */
export async function grantExp(client, userId, amount, reason = '') {
  if (!amount) {
    const { rows } = await client.query('SELECT level, exp FROM users WHERE id = $1', [userId]);
    return { leveledUp: false, level: rows[0]?.level ?? 1, exp: rows[0]?.exp ?? 0 };
  }
  const { rows } = await client.query(
    `SELECT level, exp FROM users WHERE id = $1 FOR UPDATE`,
    [userId]
  );
  if (!rows[0]) throw unprocessable('账号不存在');
  let level = rows[0].level;
  let exp = rows[0].exp + Math.round(amount);
  let leveledUp = false;
  let gainedLevels = 0;

  while (exp >= expForNextLevel(level)) {
    exp -= expForNextLevel(level);
    level += 1;
    gainedLevels += 1;
    leveledUp = true;
  }

  await client.query(
    `UPDATE users
        SET level = $2,
            exp = $3,
            total_exp = total_exp + $4,
            updated_at = NOW()
      WHERE id = $1`,
    [userId, level, exp, Math.round(amount)]
  );

  if (leveledUp) {
    await ensureCosmeticsRow(client, userId);
    await client.query(
      `UPDATE user_cosmetics_state
          SET max_hp = max_hp + $2,
              hp = max_hp + $2,
              max_mp = max_mp + $3,
              mp = max_mp + $3,
              updated_at = NOW()
        WHERE user_id = $1`,
      [
        userId,
        gainedLevels * ECONOMY.levelUpMaxHp,
        gainedLevels * ECONOMY.levelUpMaxMp,
      ]
    );
  }

  return { leveledUp, level, exp, amount: Math.round(amount), reason };
}

/** 计算连续签到天数（以给定日期为最后一天向前连续计数） */
export function computeStreak(dateStrings, todayYmd) {
  const set = new Set(dateStrings);
  if (set.size === 0) return 0;
  const shift = (ymd, days) => {
    const [y, m, d] = ymd.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    dt.setUTCDate(dt.getUTCDate() + days);
    return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
      dt.getUTCDate()
    ).padStart(2, '0')}`;
  };
  let cursor = todayYmd;
  if (!set.has(cursor)) {
    cursor = shift(todayYmd, -1);
    if (!set.has(cursor)) return 0;
  }
  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor = shift(cursor, -1);
  }
  return streak;
}

export function dailyCheckinReward(streak) {
  const bonus = Math.min(
    ECONOMY.dailyStreakBonusCap,
    Math.max(0, streak) * ECONOMY.dailyStreakBonusStep
  );
  return { gold: ECONOMY.dailyCheckinGoldBase + bonus, exp: ECONOMY.dailyCheckinExp };
}