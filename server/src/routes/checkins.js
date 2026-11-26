import { withTx, many, one } from '../db.js';
import { requireUser } from '../auth.js';
import { config } from '../config.js';
import { badRequest, conflict, forbidden, rateLimited, allowRequest, CODE } from '../http.js';
import { buildSaveState } from '../state.js';
import {
  changeGold,
  computeStreak,
  dailyCheckinReward,
  grantExp,
  lockUser,
} from '../economy.js';
import { ECONOMY } from '../catalog.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

async function todayYmd(client) {
  const { rows } = await client.query(
    `SELECT to_char((now() AT TIME ZONE $1)::date, 'YYYY-MM-DD') AS today`,
    [config.timezone]
  );
  return rows[0].today;
}

async function checkinDatesOf(client, userId) {
  const { rows } = await client.query(
    `SELECT to_char(checkin_date, 'YYYY-MM-DD') AS ymd
       FROM daily_checkins WHERE user_id = $1 ORDER BY checkin_date ASC`,
    [userId]
  );
  return rows.map((r) => r.ymd);
}

export default function registerCheckinRoutes(router) {
  // 每日签到 -----------------------------------------------------------------
  router.post('/api/v1/checkins/daily', async (ctx) => {
    const user = await requireUser(ctx);
    if (!allowRequest(`checkin:${user.id}`, config.rateLimit.checkin)) {
      throw rateLimited('签到请求过于频繁，请稍后再试');
    }
    const source = String(ctx.body.source || '签到面板打卡').slice(0, 64);

    const outcome = await withTx(async (client) => {
      await lockUser(client, user.id);
      const today = await todayYmd(client);
      const existing = await client.query(
        `SELECT 1 FROM daily_checkins WHERE user_id = $1 AND checkin_date = $2::date`,
        [user.id, today]
      );
      if (existing.rowCount) {
        throw conflict('今日已完成每日签到（每天仅限 1 次）', { today });
      }

      const datesBefore = await checkinDatesOf(client, user.id);
      const streak = computeStreak([...datesBefore, today], today);
      const reward = dailyCheckinReward(streak);

      await client.query(
        `INSERT INTO daily_checkins
           (user_id, checkin_date, is_makeup, source, exp_earned, gold_earned, streak_after)
         VALUES ($1, $2::date, FALSE, $3, $4, $5, $6)`,
        [user.id, today, source, reward.exp, reward.gold, streak]
      );
      const gold = await changeGold(client, user.id, reward.gold, {
        reason: `每日签到（连续 ${streak} 天）`,
        refType: 'daily_checkin',
        refId: today,
      });
      const expResult = await grantExp(client, user.id, reward.exp, '每日签到');
      await client.query(
        `UPDATE users
            SET checkin_streak = $2,
                total_checkins = total_checkins + 1,
                updated_at = NOW()
          WHERE id = $1`,
        [user.id, streak]
      );

      if (streak >= 3) {
        await client.query(
          `UPDATE user_cosmetics_state
              SET achievements = CASE
                    WHEN achievements @> '["streak-3"]'::jsonb THEN achievements
                    ELSE achievements || '["streak-3"]'::jsonb
                  END,
                  updated_at = NOW()
            WHERE user_id = $1`,
          [user.id]
        );
      }

      return {
        today,
        streak,
        expEarned: reward.exp,
        goldEarned: reward.gold,
        gold,
        level: expResult.level,
        exp: expResult.exp,
        totalCheckins: null,
        checkinDates: [...datesBefore, today].sort(),
      };
    });

    const state = await buildSaveState(user.id);
    const total = await one(
      `SELECT total_checkins FROM users WHERE id = $1`,
      [user.id]
    );
    return {
      code: CODE.OK,
      message: '今日签到成功',
      data: {
        ...outcome,
        totalCheckins: total?.total_checkins ?? outcome.streak,
        level: state.level,
        exp: state.exp,
        gold: state.gold,
        checkinDates: state.checkinDates,
        state,
      },
    };
  });

  // 漏签补签 -----------------------------------------------------------------
  router.post('/api/v1/checkins/makeup', async (ctx) => {
    const user = await requireUser(ctx);
    const date = String(ctx.body.date || '').trim();
    if (!DATE_RE.test(date)) throw badRequest('补签日期格式需为 YYYY-MM-DD');

    const outcome = await withTx(async (client) => {
      await lockUser(client, user.id);

      const unlocked = await client.query(
        `SELECT 1 FROM user_unlocks
          WHERE user_id = $1 AND unlock_type = 'feature' AND item_key = 'makeup-checkin'`,
        [user.id]
      );
      if (!unlocked.rowCount) {
        throw forbidden('请先消耗金币解锁【📅 签到日历漏签补签特权】');
      }

      const today = await todayYmd(client);
      if (date >= today) throw badRequest('只能为今天之前的漏签日期补签');

      const existing = await client.query(
        `SELECT 1 FROM daily_checkins WHERE user_id = $1 AND checkin_date = $2::date`,
        [user.id, date]
      );
      if (existing.rowCount) throw conflict(`${date} 已经签过到啦`);

      const gold = await changeGold(client, user.id, -ECONOMY.makeupCostGold, {
        reason: `补签日历：${date}`,
        refType: 'makeup_checkin',
        refId: date,
      });
      const expResult = await grantExp(client, user.id, ECONOMY.makeupExp, `补签 ${date}`);
      const dates = await checkinDatesOf(client, user.id);
      const nextDates = [...dates, date].sort();
      const streak = computeStreak(nextDates, today);

      await client.query(
        `INSERT INTO daily_checkins
           (user_id, checkin_date, is_makeup, source, exp_earned, gold_earned, streak_after)
         VALUES ($1, $2::date, TRUE, $3, $4, 0, $5)`,
        [user.id, date, 'makeup', ECONOMY.makeupExp, streak]
      );
      await client.query(
        `UPDATE users SET checkin_streak = $2, total_checkins = total_checkins + 1 WHERE id = $1`,
        [user.id, streak]
      );

      return {
        date,
        goldCost: ECONOMY.makeupCostGold,
        expEarned: ECONOMY.makeupExp,
        streak,
        gold,
        level: expResult.level,
        exp: expResult.exp,
        checkinDates: nextDates,
      };
    });

    const state = await buildSaveState(user.id);
    return {
      code: CODE.OK,
      message: `补签成功：${date}`,
      data: {
        ...outcome,
        level: state.level,
        exp: state.exp,
        gold: state.gold,
        checkinDates: state.checkinDates,
        state,
      },
    };
  });

  // 签到统计（后台仪表盘 / 调试使用） ---------------------------------------
  router.get('/api/v1/checkins/summary', async (ctx) => {
    const user = await requireUser(ctx);
    const dates = await many(
      `SELECT to_char(checkin_date, 'YYYY-MM-DD') AS ymd, is_makeup
         FROM daily_checkins WHERE user_id = $1 ORDER BY checkin_date ASC`,
      [user.id]
    );
    return {
      code: CODE.OK,
      message: 'OK',
      data: {
        dates: dates.map((d) => d.ymd),
        makeupDates: dates.filter((d) => d.is_makeup).map((d) => d.ymd),
        streak: computeStreak(
          dates.map((d) => d.ymd),
          (await one(`SELECT to_char((now() AT TIME ZONE $1)::date,'YYYY-MM-DD') AS today`, [
            config.timezone,
          ])).today
        ),
        total: dates.length,
      },
    };
  });
}

export { todayYmd, checkinDatesOf };