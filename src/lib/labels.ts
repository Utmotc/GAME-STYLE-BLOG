export const questTypeLabels: Record<string, string> = {
  'MAIN QUEST': '主线任务',
  'SIDE QUEST': '支线任务',
  'LORE QUEST': '文献任务',
  'CRAFT QUEST': '工艺任务',
  'SECRET BOSS': '隐藏首领',
};

export function questTypeLabel(value: string): string {
  return questTypeLabels[value] ?? value;
}

export function levelLabel(value: string): string {
  return value.replace(/^LV\.?\s*/i, '等级 ');
}

export const itemTypeLabels: Record<string, string> = {
  WEAPON: '武器',
  ARMOR: '护具',
  RELIC: '圣物',
  POTION: '魔药',
  KEY: '钥匙',
  PET: '伙伴',
};

export const rarityLabels: Record<string, string> = {
  COMMON: '普通',
  RARE: '稀有',
  EPIC: '史诗',
  LEGENDARY: '传说',
};

export function itemTypeLabel(value: string): string {
  return itemTypeLabels[value] ?? value;
}

export function rarityLabel(value: string): string {
  return rarityLabels[value] ?? value;
}

export function levelNumber(value: string): string {
  return value.replace(/^LV\.?\s*/i, '');
}
