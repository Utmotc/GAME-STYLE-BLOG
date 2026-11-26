import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ITEMS, SITE_FEATURES, UI_COSMETICS, CHESTS, ECONOMY, expForNextLevel } from '../src/catalog.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

const extractPrices = (source, marker) => {
  const start = source.search(new RegExp(marker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.notEqual(start, -1, `未在源码中找到 ${marker}`);
  const end = source.indexOf('];', start);
  const block = source.slice(start, end === -1 ? undefined : end);
  const map = {};
  const re = /id:\s*'([^']+)'[\s\S]*?price:\s*(\d+)/g;
  let match;
  while ((match = re.exec(block))) {
    map[match[1]] = Number(match[2]);
  }
  return map;
};

test('商铺功能权限价格与前端 rpg-engine.ts 完全一致', () => {
  const source = readFileSync(resolve(root, 'src/scripts/rpg-engine.ts'), 'utf8');
  const frontend = extractPrices(source, 'export const SITE_FEATURES');
  const backend = Object.fromEntries(SITE_FEATURES.map((f) => [f.id, f.price]));
  assert.deepEqual(backend, frontend);
});

test('UI 主题道具价格与前端 rpg-engine.ts 完全一致', () => {
  const source = readFileSync(resolve(root, 'src/scripts/rpg-engine.ts'), 'utf8');
  const frontend = extractPrices(source, 'export const UI_THEME_PROPS');
  const backend = Object.fromEntries(UI_COSMETICS.map((c) => [c.id, c.price]));
  assert.deepEqual(backend, frontend);
  assert.equal(UI_COSMETICS.length, 10);
});

test('RPG 道具目录与前端 site.ts 保持一致', () => {
  const source = readFileSync(resolve(root, 'src/data/site.ts'), 'utf8');
  const frontend = extractPrices(source, 'items: [');
  const backend = Object.fromEntries(ITEMS.map((item) => [item.id, item.price]));
  for (const [id, price] of Object.entries(frontend)) {
    assert.equal(backend[id], price, `道具 ${id} 价格与前端不一致`);
  }
});

test('地图宝箱奖励与 overworld.ts 保持一致', () => {
  const source = readFileSync(resolve(root, 'src/scripts/overworld.ts'), 'utf8');
  for (const [id, chest] of Object.entries(CHESTS)) {
    const blockRe = new RegExp(
      `id:\\s*'${id}'[\\s\\S]{0,800}?chestGold:\\s*(\\d+)[\\s\\S]{0,120}?chestExp:\\s*(\\d+)`
    );
    const match = blockRe.exec(source);
    assert.ok(match, `未在 overworld.ts 中找到宝箱 ${id}`);
    assert.equal(chest.gold, Number(match[1]), `宝箱 ${id} 金币不一致`);
    assert.equal(chest.exp, Number(match[2]), `宝箱 ${id} 经验不一致`);
  }
});

test('等级曲线与前端 expForNextLevel 一致 (100 + lv*50)', () => {
  const source = readFileSync(resolve(root, 'src/scripts/rpg-engine.ts'), 'utf8');
  assert.match(source, /expForNextLevel\(lv = this\.state\.level\): number \{\s*return 100 \+ lv \* 50;/);
  assert.equal(expForNextLevel(1), 150);
  assert.equal(expForNextLevel(6), 400);
  assert.equal(ECONOMY.levelBase, 100);
  assert.equal(ECONOMY.levelStep, 50);
});

test('种子数据覆盖全部 Markdown 内容且正文非空', () => {
  const postsDir = resolve(root, 'src/content/posts');
  const markdownSlugs = readdirSync(postsDir)
    .filter((name) => name.endsWith('.md'))
    .map((name) => name.replace(/\.md$/, ''))
    .sort();

  const seed = JSON.parse(readFileSync(resolve(root, 'server/seed/posts.json'), 'utf8'));
  const seedSlugs = seed.posts.map((p) => p.slug).sort();
  assert.deepEqual(seedSlugs, markdownSlugs);
  for (const post of seed.posts) {
    assert.ok(post.title.length > 4, `${post.slug} 缺少标题`);
    assert.ok(post.body.length > 200, `${post.slug} 正文过短`);
    assert.ok(post.description.length > 4, `${post.slug} 缺少摘要`);
  }
  assert.ok(seed.site.tagline.length > 0);
  // 仅保留作者本人的历史留言，不再预置任何演示用户评论
  assert.ok(seed.comments.length >= 2);
  assert.ok(seed.comments.every((c) => c.username === 'Utmotc'));
});