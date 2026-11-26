import { withTx } from '../db.js';
import { requireUser } from '../auth.js';
import { config } from '../config.js';
import {
  ACHIEVEMENT_IDS,
  CHESTS,
  ECONOMY,
  findItem,
} from '../catalog.js';
import { badRequest, conflict, forbidden, notFound, CODE } from '../http.js';
import { buildSaveState } from '../state.js';
import { changeGold, ensureCosmeticsRow, grantExp, lockUser } from '../economy.js';

export default function registerGameRoutes(router) {
  // 地图宝箱（每个账号永久仅一次） ------------------------------------------
  router.post('/api/v1/game/chests/:id/open', async (ctx) => {
    const user = await requireUser(ctx);
    const chestId = String(ctx.params.id);
    const chest = CHESTS[chestId];
    if (!chest) throw notFound('宝箱不存在');

    const result = await withTx(async (client) => {
      await lockUser(client, user.id);
      const cosmetics = await ensureCosmeticsRow(client, user.id);
      const opened = Array.isArray(cosmetics.opened_chests) ? cosmetics.opened_chests : [];
      if (opened.includes(chestId)) throw conflict('该宝箱已经开启过了');

      await client.query(
        `UPDATE user_cosmetics_state
            SET opened_chests = opened_chests || to_jsonb($2::text), updated_at = NOW()
          WHERE user_id = $1`,
        [user.id, chestId]
      );
      if (chest.item) {
        await client.query(
          `UPDATE user_cosmetics_state
              SET inventory_items = CASE
                    WHEN inventory_items @> to_jsonb($2::text) THEN inventory_items
                    ELSE inventory_items || to_jsonb($2::text)
                  END
            WHERE user_id = $1`,
          [user.id, chest.item]
        );
      }
      const gold = await changeGold(client, user.id, chest.gold, {
        reason: `开启${chest.name}`,
        refType: 'chest',
        refId: chestId,
      });
      await grantExp(client, user.id, chest.exp, `开启${chest.name}`);
      return { chestId, name: chest.name, gold, item: chest.item };
    });

    const state = await buildSaveState(user.id);
    return {
      code: CODE.OK,
      message: `开启${result.name}成功：+${CHESTS[chestId].gold} 金币 / +${CHESTS[chestId].exp} 经验`,
      data: { ...result, gold: state.gold, state },
    };
  });

  // 兑换道具 ----------------------------------------------------------------
  router.post('/api/v1/game/items/:id/buy', async (ctx) => {
    const user = await requireUser(ctx);
    const item = findItem(String(ctx.params.id));
    if (!item) throw notFound('道具不存在');
    if (item.price <= 0) throw badRequest('该道具无需兑换');

    const result = await withTx(async (client) => {
      await lockUser(client, user.id);
      const cosmetics = await ensureCosmeticsRow(client, user.id);
      const inventory = Array.isArray(cosmetics.inventory_items) ? cosmetics.inventory_items : [];
      if (item.type !== 'POTION' && inventory.includes(item.id)) {
        throw conflict(`你已经拥有【${item.name}】了`);
      }

      const gold = await changeGold(client, user.id, -item.price, {
        reason: `兑换道具：${item.name}`,
        refType: 'item_purchase',
        refId: item.id,
      });

      if (item.type === 'POTION') {
        await client.query(
          `UPDATE user_cosmetics_state
              SET inventory_items = CASE
                    WHEN inventory_items @> to_jsonb($2::text) THEN inventory_items
                    ELSE inventory_items || to_jsonb($2::text)
                  END,
                  hp = LEAST(max_hp, hp + 50),
                  mp = LEAST(max_mp, mp + 30),
                  updated_at = NOW()
            WHERE user_id = $1`,
          [user.id, item.id]
        );
      } else {
        await client.query(
          `UPDATE user_cosmetics_state
              SET inventory_items = inventory_items || to_jsonb($2::text),
                  updated_at = NOW()
            WHERE user_id = $1`,
          [user.id, item.id]
        );
      }
      return { itemId: item.id, name: item.name, gold };
    });

    const state = await buildSaveState(user.id);
    return {
      code: CODE.OK,
      message: `兑换成功：${result.name}`,
      data: { ...result, gold: state.gold, state },
    };
  });

  // 穿戴 / 使用道具 ----------------------------------------------------------
  router.post('/api/v1/game/items/:id/equip', async (ctx) => {
    const user = await requireUser(ctx);
    const item = findItem(String(ctx.params.id));
    if (!item) throw notFound('道具不存在');

    const result = await withTx(async (client) => {
      await lockUser(client, user.id);
      const cosmetics = await ensureCosmeticsRow(client, user.id);
      const inventory = Array.isArray(cosmetics.inventory_items) ? cosmetics.inventory_items : [];
      if (!inventory.includes(item.id)) throw forbidden('背包中没有该道具');

      if (item.type === 'POTION') {
        await client.query(
          `UPDATE user_cosmetics_state
              SET hp = LEAST(max_hp, hp + 50), mp = LEAST(max_mp, mp + 30), updated_at = NOW()
            WHERE user_id = $1`,
          [user.id]
        );
        return { action: 'drink', itemId: item.id };
      }
      if (item.type === 'KEY') {
        return { action: 'info', itemId: item.id };
      }

      const slotMap = { WEAPON: 'weapon', ARMOR: 'armor', RELIC: 'relic', PET: 'pet' };
      const slot = slotMap[item.type];
      if (!slot) throw badRequest('该道具无法装备');
      const equipped = { ...(cosmetics.equipped_slots || {}) };
      const equippedNow = equipped[slot] === item.id;
      equipped[slot] = equippedNow ? '' : item.id;
      await client.query(
        `UPDATE user_cosmetics_state SET equipped_slots = $2::jsonb, updated_at = NOW()
          WHERE user_id = $1`,
        [user.id, JSON.stringify(equipped)]
      );
      return { action: equippedNow ? 'unequip' : 'equip', itemId: item.id, slot };
    });

    const state = await buildSaveState(user.id);
    return {
      code: CODE.OK,
      message: 'OK',
      data: { ...result, state },
    };
  });

  // 与提交猫互动（每日一次奖励） ---------------------------------------------
  router.post('/api/v1/game/interact', async (ctx) => {
    const user = await requireUser(ctx);
    const type = String(ctx.body.type || 'cat');
    if (type !== 'cat') throw badRequest('不支持的互动类型');

    const result = await withTx(async (client) => {
      await lockUser(client, user.id);
      const cosmetics = await ensureCosmeticsRow(client, user.id);
      const { rows } = await client.query(
        `SELECT to_char((now() AT TIME ZONE $1)::date, 'YYYY-MM-DD') AS today,
                to_char(last_cat_pet_date, 'YYYY-MM-DD') AS last_date
           FROM user_cosmetics_state WHERE user_id = $2`,
        [config.timezone, user.id]
      );
      const { today, last_date: lastDate } = rows[0];
      if (lastDate === today) {
        throw conflict('今天已经撸过提交猫啦，明天再来～');
      }
      await client.query(
        `UPDATE user_cosmetics_state
            SET last_cat_pet_date = $2::date,
                petted_cat_count = petted_cat_count + 1,
                achievements = CASE
                  WHEN achievements @> '["cat-lover"]'::jsonb THEN achievements
                  ELSE achievements || '["cat-lover"]'::jsonb
                END,
                updated_at = NOW()
          WHERE user_id = $1`,
        [user.id, today]
      );
      const gold = await changeGold(client, user.id, ECONOMY.catPetGold, {
        reason: '提交猫叼来的幸运币',
        refType: 'cat_pet',
        refId: today,
      });
      await grantExp(client, user.id, ECONOMY.catPetExp, '撸猫使魔提交猫');
      return { gold, today };
    });

    const state = await buildSaveState(user.id);
    return {
      code: CODE.OK,
      message: `提交猫很开心：+${ECONOMY.catPetGold} 金币 / +${ECONOMY.catPetExp} 经验`,
      data: { ...result, gold: state.gold, state },
    };
  });

  // 通用 RPG 状态同步（生命/法力、装备、成就等非货币字段） -------------------
  router.put('/api/v1/rpg/state', async (ctx) => {
    const user = await requireUser(ctx);
    const body = ctx.body;
    const affected = [];

    const state = await withTx(async (client) => {
      await lockUser(client, user.id);
      const cosmetics = await ensureCosmeticsRow(client, user.id);

      const sets = [];
      const params = [user.id];

      if (body.hp !== undefined || body.mp !== undefined) {
        const hp =
          body.hp === undefined ? cosmetics.hp : Math.max(0, Math.round(Number(body.hp)));
        const mp =
          body.mp === undefined ? cosmetics.mp : Math.max(0, Math.round(Number(body.mp)));
        params.push(hp, mp);
        sets.push(`hp = LEAST(max_hp, $${params.length - 1})`, `mp = LEAST(max_mp, $${params.length})`);
        affected.push('hp', 'mp');
      }

      if (body.equipped && typeof body.equipped === 'object') {
        const inventory = Array.isArray(cosmetics.inventory_items)
          ? cosmetics.inventory_items
          : [];
        const next = {};
        for (const slot of ['weapon', 'armor', 'relic', 'pet']) {
          const value = body.equipped[slot];
          if (value === undefined) {
            next[slot] = cosmetics.equipped_slots?.[slot] ?? '';
            continue;
          }
          if (value && !inventory.includes(value)) {
            throw badRequest(`未拥有道具：${value}`);
          }
          next[slot] = value || '';
        }
        params.push(JSON.stringify(next));
        sets.push(`equipped_slots = $${params.length}::jsonb`);
        affected.push('equipped');
      }

      if (Array.isArray(body.achievements)) {
        const valid = body.achievements.filter((id) => ACHIEVEMENT_IDS.includes(id));
        if (valid.length) {
          params.push(JSON.stringify(valid));
          sets.push(
            `achievements = (
               SELECT COALESCE(jsonb_agg(DISTINCT value), '[]'::jsonb)
                 FROM jsonb_array_elements_text(achievements || $${params.length}::jsonb) AS value
             )`
          );
          affected.push('achievements');
        }
      }

      if (sets.length) {
        sets.push('updated_at = NOW()');
        await client.query(
          `UPDATE user_cosmetics_state SET ${sets.join(', ')} WHERE user_id = $1`,
          params
        );
      }
      return buildSaveState(user.id);
    });

    return {
      code: CODE.OK,
      message: 'RPG 状态已同步',
      data: { affected, state },
    };
  });

  // 消耗金币解锁隐藏内容（获取 GitHub 秘银钥匙） ---------------------------
  router.post('/api/v1/game/secret-unlock', async (ctx) => {
    const user = await requireUser(ctx);
    const SECRET_COST = 40;

    const result = await withTx(async (client) => {
      await lockUser(client, user.id);
      const cosmetics = await ensureCosmeticsRow(client, user.id);
      const inventory = Array.isArray(cosmetics.inventory_items) ? cosmetics.inventory_items : [];
      if (inventory.includes('mithril-key')) {
        return { already: true, gold: null };
      }
      const gold = await changeGold(client, user.id, -SECRET_COST, {
        reason: '解锁隐藏内容',
        refType: 'secret_unlock',
        refId: 'mithril-key',
      });
      await client.query(
        `UPDATE user_cosmetics_state
            SET inventory_items = inventory_items || to_jsonb('mithril-key'::text),
                updated_at = NOW()
          WHERE user_id = $1`,
        [user.id]
      );
      return { already: false, gold };
    });

    const state = await buildSaveState(user.id);
    return {
      code: CODE.OK,
      message: result.already
        ? '你已经拥有【GitHub 密钥】，隐藏内容现已解锁'
        : '已消耗 40 金币解锁隐藏内容，并获得【GitHub 密钥】',
      data: {
        costGold: result.already ? 0 : SECRET_COST,
        gold: state.gold,
        state,
      },
    };
  });

  // 兼容别名：道具信息查询 ---------------------------------------------------
  router.get('/api/v1/game/items', async () => ({
    code: CODE.OK,
    message: 'OK',
    data: {
      items: (await import('../catalog.js')).ITEMS,
      chests: Object.entries(CHESTS).map(([id, chest]) => ({ id, ...chest })),
    },
  }));

}