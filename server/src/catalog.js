/**
 * 服务端唯一权威的商品/奖励目录。
 * 数值必须与前端 `src/scripts/rpg-engine.ts` 中的 SITE_FEATURES / UI_THEME_PROPS
 * 以及 `src/data/site.ts` 中的 items、overworld.ts 中的宝箱保持完全一致，
 * tests/catalog.test.js 会做源码比对，防止两端价格漂移。
 */

export const SITE_FEATURES = [
  {
    id: 'like-feature',
    name: '👍 项目点赞与热度助威权限',
    price: 30,
    exp: 25,
  },
  {
    id: 'comment-feature',
    name: '💬 项目评论与像素留言板权限',
    price: 50,
    exp: 25,
  },
  {
    id: 'makeup-checkin',
    name: '📅 签到日历漏签补签特权',
    price: 40,
    exp: 25,
  },
  {
    id: 'title-badge',
    name: '🎨 账号专属炫彩头衔铭牌',
    price: 60,
    exp: 25,
  },
];

export const UI_COSMETICS = [
  { id: 'theme-gameboy', category: 'theme', price: 45, exp: 20 },
  { id: 'theme-cyber', category: 'theme', price: 55, exp: 20 },
  { id: 'theme-amber', category: 'theme', price: 45, exp: 20 },
  { id: 'fx-snow', category: 'weather', price: 40, exp: 20 },
  { id: 'fx-fireflies', category: 'weather', price: 45, exp: 20 },
  { id: 'fx-sakura', category: 'weather', price: 45, exp: 20 },
  { id: 'cursor-sword', category: 'cursor', price: 35, exp: 20 },
  { id: 'cursor-paw', category: 'cursor', price: 35, exp: 20 },
  { id: 'cursor-wand', category: 'cursor', price: 35, exp: 20 },
  { id: 'frame-crown', category: 'frame', price: 50, exp: 20 },
];

export const AVAILABLE_TITLES = [
  '💎 开源赞助人',
  '🕹️ 16-Bit 头号玩家',
  '🧙‍♂️ 代码炼金术师',
  '⚡ 开源先锋',
];

/** RPG 道具目录（与 src/data/site.ts 的 site.items 对齐） */
export const ITEMS = [
  { id: 'mech-blade', name: '机械键盘', type: 'WEAPON', price: 0, atk: 12, int: 4, luck: 5 },
  { id: 'coffee-elixir', name: '手冲咖啡', type: 'POTION', price: 25 },
  { id: 'cat-bit', name: '提交猫', type: 'PET', price: 0, atk: 5, int: 10, luck: 20 },
  { id: 'rune-reducer', name: 'Tauri 工作台', type: 'RELIC', price: 60, atk: 3, int: 10, luck: 4 },
  { id: 'crt-goggles', name: 'VS Code 护目镜', type: 'ARMOR', price: 80, atk: 4, int: 14, luck: 8 },
  { id: 'sage-bookmark', name: 'README 书签', type: 'RELIC', price: 45, atk: 2, int: 8, luck: 6 },
  { id: 'mithril-key', name: 'GitHub 密钥', type: 'KEY', price: 90, luck: 12 },
  { id: 'ring-infinite', name: '无限算力指环', type: 'RELIC', price: 180, atk: 18, int: 18, luck: 15 },
];

/** 世界地图宝箱（与 overworld.ts 中 chest-1/2/3 对齐，账号内永久仅可开启一次） */
export const CHESTS = {
  'chest-1': { name: '溪畔藏书箱', gold: 35, exp: 45, item: 'coffee-elixir' },
  'chest-2': { name: '废弃工坊宝箱', gold: 45, exp: 55, item: 'sage-bookmark' },
  'chest-3': { name: '秘银宝箱', gold: 80, exp: 90, item: 'mithril-key' },
};

/** 经济参数（与前端引擎保持一致的展示口径） */
export const ECONOMY = {
  registerGold: 100,
  dailyCheckinExp: 60,
  dailyCheckinGoldBase: 30,
  dailyStreakBonusCap: 30,
  dailyStreakBonusStep: 5,
  makeupCostGold: 15,
  makeupExp: 40,
  likeExp: 15,
  commentExp: 20,
  catPetExp: 20,
  catPetGold: 15,
  levelBase: 100,
  levelStep: 50,
  levelUpMaxHp: 20,
  levelUpMaxMp: 10,
};

export const findFeature = (id) => SITE_FEATURES.find((f) => f.id === id) || null;
export const findCosmetic = (id) => UI_COSMETICS.find((c) => c.id === id) || null;
export const findItem = (id) => ITEMS.find((i) => i.id === id) || null;

export function expForNextLevel(level) {
  return ECONOMY.levelBase + level * ECONOMY.levelStep;
}

export const MOOD_TAGS = [
  '🔥 硬核实用',
  '🚀 已 Star',
  '💡 思路清奇',
  '🛠️ 催更支持',
  '🎨 像素美学',
  '🐛 捉虫反馈',
];

/** 成就 ID（与 src/data/site.ts 的 site.achievements + overworld 内置成就对齐） */
export const ACHIEVEMENT_IDS = [
  'anr-studio',
  'dsh-balance',
  'login-ccit',
  'three-repos',
  'tauri-desktop',
  'pixel-ui',
  'first-step',
  'cat-lover',
  'streak-3',
];