import { withTx } from '../db.js';
import { requireUser } from '../auth.js';
import {
  AVAILABLE_TITLES,
  SITE_FEATURES,
  UI_COSMETICS,
  findCosmetic,
  findFeature,
} from '../catalog.js';
import { badRequest, forbidden, rateLimited, allowRequest, CODE } from '../http.js';
import { buildSaveState } from '../state.js';
import { changeGold, ensureCosmeticsRow, grantExp, lockUser } from '../economy.js';
import { config } from '../config.js';

const CATEGORY_COLUMN = {
  theme: 'active_special_theme',
  weather: 'active_weather_fx',
  cursor: 'active_cursor_skin',
  frame: 'active_avatar_frame',
};

const catalogPayload = () => ({
  features: SITE_FEATURES.map((f) => ({
    id: f.id,
    name: f.name,
    icon: f.name.slice(0, 2),
    price: f.price,
    shortDesc: '',
    fullDesc: '',
  })),
  cosmetics: UI_COSMETICS.map((c) => ({
    id: c.id,
    category: c.category,
    categoryLabel: c.category,
    name: c.id,
    price: c.price,
    shortDesc: '',
  })),
  titles: AVAILABLE_TITLES,
});

export default function registerShopRoutes(router) {
  router.get('/api/v1/shop/catalog', async () => ({
    code: CODE.OK,
    message: 'OK',
    data: catalogPayload(),
  }));

  const unlockFeatureHandler = async (ctx) => {
    const user = await requireUser(ctx);
    if (!allowRequest(`unlock:${user.id}`, config.rateLimit.unlock)) {
      throw rateLimited('操作太频繁，请稍后再试');
    }
    const feature = findFeature(String(ctx.body.featureId || ''));
    if (!feature) throw badRequest('不支持的功能权限 ID');

    const result = await withTx(async (client) => {
      await lockUser(client, user.id);
      const existing = await client.query(
        `SELECT 1 FROM user_unlocks
          WHERE user_id = $1 AND unlock_type = 'feature' AND item_key = $2`,
        [user.id, feature.id]
      );
      if (existing.rowCount) {
        return { already: true, gold: null, customTitle: null };
      }

      const gold = await changeGold(client, user.id, -feature.price, {
        reason: `解锁网站功能：${feature.name}`,
        refType: 'unlock_feature',
        refId: feature.id,
      });
      await client.query(
        `INSERT INTO user_unlocks (user_id, unlock_type, item_key, gold_cost)
         VALUES ($1, 'feature', $2, $3)`,
        [user.id, feature.id, feature.price]
      );
      await grantExp(client, user.id, feature.exp, `解锁网站功能【${feature.name}】`);

      let customTitle = null;
      if (feature.id === 'title-badge') {
        await ensureCosmeticsRow(client, user.id);
        const current = await client.query(
          `SELECT custom_title FROM user_cosmetics_state WHERE user_id = $1`,
          [user.id]
        );
        if (!current.rows[0]?.custom_title) {
          const chosen = AVAILABLE_TITLES[0];
          await client.query(
            `UPDATE user_cosmetics_state SET custom_title = $2, updated_at = NOW() WHERE user_id = $1`,
            [user.id, chosen]
          );
          customTitle = chosen;
        }
      }
      return { already: false, gold, customTitle };
    });

    const state = await buildSaveState(user.id);
    return {
      code: CODE.OK,
      message: result.already
        ? `✓ 你已永久解锁【${feature.name}】`
        : `已永久解锁【${feature.name}】`,
      data: {
        featureId: feature.id,
        unlockedFeatures: state.unlockedFeatures,
        gold: state.gold,
        customTitle: state.customTitle,
        state,
      },
    };
  };

  // 前端 api-client 使用 /shop/features/unlock；文档示例使用 /shop/unlock-feature
  router.post('/api/v1/shop/features/unlock', unlockFeatureHandler);
  router.post('/api/v1/shop/unlock-feature', unlockFeatureHandler);

  const selectTitleHandler = async (ctx) => {
    const user = await requireUser(ctx);
    const raw = ctx.body.titleId ?? ctx.body.title ?? '';
    const title = String(raw);

    const result = await withTx(async (client) => {
      await lockUser(client, user.id);
      const unlocked = await client.query(
        `SELECT 1 FROM user_unlocks
          WHERE user_id = $1 AND unlock_type = 'feature' AND item_key = 'title-badge'`,
        [user.id]
      );
      if (!unlocked.rowCount) {
        throw forbidden('请先消耗 60 金币解锁【🎨 账号专属炫彩头衔铭牌】权限');
      }
      if (title !== '' && !AVAILABLE_TITLES.includes(title)) {
        throw badRequest('不支持的头衔');
      }
      await ensureCosmeticsRow(client, user.id);
      await client.query(
        `UPDATE user_cosmetics_state SET custom_title = $2, updated_at = NOW() WHERE user_id = $1`,
        [user.id, title]
      );
      return { customTitle: title };
    });

    return {
      code: CODE.OK,
      message: title ? `已佩戴专属头衔：${title}` : '已隐藏专属头衔展示',
      data: result,
    };
  };

  router.put('/api/v1/shop/titles/select', selectTitleHandler);
  router.put('/api/v1/shop/select-title', selectTitleHandler);

  const toggleCosmeticHandler = async (ctx) => {
    const user = await requireUser(ctx);
    if (!allowRequest(`cosmetic:${user.id}`, config.rateLimit.unlock)) {
      throw rateLimited('操作太频繁，请稍后再试');
    }
    const prop = findCosmetic(String(ctx.body.propId || ''));
    if (!prop) throw badRequest('不支持的道具 ID');
    const column = CATEGORY_COLUMN[prop.category];

    const result = await withTx(async (client) => {
      await lockUser(client, user.id);
      const cosmetics = await ensureCosmeticsRow(client, user.id);
      const unlockedRows = await client.query(
        `SELECT item_key FROM user_unlocks
          WHERE user_id = $1 AND unlock_type = 'cosmetic'`,
        [user.id]
      );
      const unlockedKeys = unlockedRows.rows.map((r) => r.item_key);
      const alreadyUnlocked = unlockedKeys.includes(prop.id);

      if (alreadyUnlocked) {
        let active = false;
        if (prop.category === 'frame') {
          active = !cosmetics.active_avatar_frame;
          await client.query(
            `UPDATE user_cosmetics_state SET active_avatar_frame = $2, updated_at = NOW()
              WHERE user_id = $1`,
            [user.id, active]
          );
        } else {
          active = cosmetics[column] !== prop.id;
          await client.query(
            `UPDATE user_cosmetics_state SET ${column} = $2, updated_at = NOW()
              WHERE user_id = $1`,
            [user.id, active ? prop.id : '']
          );
        }
        return { unlocked: false, active };
      }

      const gold = await changeGold(client, user.id, -prop.price, {
        reason: `解锁主题道具：${prop.id}`,
        refType: 'unlock_cosmetic',
        refId: prop.id,
      });
      await client.query(
        `INSERT INTO user_unlocks (user_id, unlock_type, item_key, gold_cost)
         VALUES ($1, 'cosmetic', $2, $3)`,
        [user.id, prop.id, prop.price]
      );
      if (prop.category === 'frame') {
        await client.query(
          `UPDATE user_cosmetics_state SET active_avatar_frame = TRUE, updated_at = NOW()
            WHERE user_id = $1`,
          [user.id]
        );
      } else {
        await client.query(
          `UPDATE user_cosmetics_state SET ${column} = $2, updated_at = NOW()
            WHERE user_id = $1`,
          [user.id, prop.id]
        );
      }
      await grantExp(client, user.id, prop.exp, `解锁主题道具【${prop.id}】`);
      return { unlocked: true, active: true, gold };
    });

    const state = await buildSaveState(user.id);
    const active = Object.values(state.activeCosmetics).includes(prop.id);
    return {
      code: CODE.OK,
      message: result.unlocked
        ? `已解锁并启用【${prop.id}】`
        : active
          ? `已启用【${prop.id}】`
          : `已关闭【${prop.id}】`,
      data: {
        propId: prop.id,
        unlocked: true,
        active,
        unlockedCosmetics: state.unlockedCosmetics,
        activeCosmetics: state.activeCosmetics,
        gold: state.gold,
        state,
      },
    };
  };

  router.post('/api/v1/shop/cosmetics/toggle', toggleCosmeticHandler);

  // 金币流水 ----------------------------------------------------------------
  router.get('/api/v1/account/gold-logs', async (ctx) => {
    const user = await requireUser(ctx);
    const limit = Math.min(50, Math.max(1, Number(ctx.query.get('limit') || 15)));
    const state = await buildSaveState(user.id);
    return {
      code: CODE.OK,
      message: 'OK',
      data: {
        currentGold: state.gold,
        logs: state.goldHistory.slice(0, limit).map((entry) => ({
          id: entry.id,
          amount: entry.amount,
          balanceAfter: entry.balanceAfter ?? null,
          reason: entry.reason,
          time: entry.time,
        })),
        state,
      },
    };
  });
}