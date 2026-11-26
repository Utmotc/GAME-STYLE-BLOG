#!/usr/bin/env node
/**
 * 从 Astro 内容集合（src/content/posts/*.md）与 src/data/site.ts 生成后端种子数据。
 * 生成结果写入 server/seed/posts.json，供 `npm run seed` 导入 PostgreSQL。
 *
 * 用法：node server/scripts/build-seed.mjs
 */
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '../..');
const postsDir = resolve(projectRoot, 'src/content/posts');
const outFile = resolve(projectRoot, 'server/seed/posts.json');

const unquote = (value) => {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith("'") && trimmed.endsWith("'")) ||
    (trimmed.startsWith('"') && trimmed.endsWith('"'))
  ) {
    return trimmed.slice(1, -1).replace(/\\(['"])/g, '$1').replace(/''/g, "'");
  }
  return trimmed;
};

const parseValue = (raw) => {
  const value = raw.trim();
  if (value === 'true') return true;
  if (value === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(value)) return Number(value);
  if (value.startsWith('[') && value.endsWith(']')) {
    const inner = value.slice(1, -1).trim();
    if (!inner) return [];
    return inner
      .split(',')
      .map((item) => unquote(item))
      .filter((item) => item !== '');
  }
  return unquote(value);
};

const parseFrontmatter = (raw) => {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(raw);
  if (!match) throw new Error('缺少 YAML frontmatter');
  const meta = {};
  for (const line of match[1].split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const idx = line.indexOf(':');
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim();
    meta[key] = parseValue(line.slice(idx + 1));
  }
  return { meta, body: match[2].trim() };
};

const levelNumber = (levelText) => {
  const match = /(\d+)/.exec(String(levelText || ''));
  return match ? Number(match[1]) : 1;
};

/** 历史人气基数（与前端 ensureProjectLikesMap / 详情页初始点赞数保持一致） */
const LIKES_BASE = { 'anr-studio': 42, 'dsh-balance-card': 29, loginccitnet: 35 };
/** 历史打卡基数（与架构文档示例数据一致，避免首次部署时页面热度全为 0） */
const CHECKINS_BASE = { 'anr-studio': 19, 'dsh-balance-card': 11, loginccitnet: 6 };

const posts = readdirSync(postsDir)
  .filter((name) => name.endsWith('.md'))
  .map((name) => {
    const slug = name.replace(/\.md$/, '');
    const raw = readFileSync(resolve(postsDir, name), 'utf8');
    const { meta, body } = parseFrontmatter(raw);
    const githubLink = /\]\((https:\/\/github\.com\/[^)\s]+)\)/.exec(body);
    return {
      slug,
      contentType: meta.contentType || 'project',
      questId: meta.questId || 'Q-01',
      questType: meta.questType || 'MAIN QUEST',
      title: meta.title,
      description: meta.description,
      body,
      category: meta.category || '开源工坊',
      rank: meta.rank || 'A',
      difficulty: Number(meta.stars || 3),
      recLevel: levelNumber(meta.level),
      areaCn: meta.areaCn || '开源工坊',
      areaEn: meta.area || 'WORKSHOP',
      bossId: meta.bossId || 'feature-creep',
      expReward: Number(meta.expReward || 120),
      goldReward: Number(meta.goldReward || 50),
      dropItem: meta.dropItem || 'rune-reducer',
      dropItemName: meta.dropItemName || '开源徽章',
      secret: Boolean(meta.secret),
      date: String(meta.date || '').slice(0, 10),
      githubRepoUrl: githubLink ? githubLink[1] : null,
      likesCount: LIKES_BASE[slug] ?? 0,
      checkinsCount: CHECKINS_BASE[slug] ?? 0,
      tags: Array.isArray(meta.tags) ? meta.tags : [],
    };
  })
  .sort((a, b) => (a.date < b.date ? 1 : -1));

/** 站点默认配置（取自 src/data/site.ts 的静态种子值，后台可动态覆盖） */
const site = {
  name: 'UTMOTC 开源工坊',
  subtitle: '16-BIT 开源纪事',
  author: 'UTMOTC',
  role: '独立开发者 / 开源工具作者',
  location: 'GitHub · 在线',
  github: 'https://github.com/Utmotc',
  tagline: '把想法做成能跑起来的小工具，把仓库写成可以慢慢读的章节。',
  description:
    'UTMOTC 的个人博客：记录 GitHub 上的开源仓库、桌面工具、DSH 插件与自动化实验。ANR-Studio、dsh-balance-card、LoginCCITNet 都在这里。',
  bio: '我是 UTMOTC，一个喜欢把想法做成工具的人。白天写 TypeScript / React，偶尔用 Rust / Tauri 做桌面端，也会用 Java 写点自动化。GitHub 上的三个公开仓库——ANR-Studio、dsh-balance-card、LoginCCITNet——是我近几年的试验田。希望这些工具都能做到：打开就能用，关掉不打扰。',
  now: [
    { key: '在做', value: 'ANR-Studio · Tauri 2 + React 桌面工具', tag: '在做' },
    { key: '在维护', value: 'LoginCCITNet · 校园网自动登录', tag: '维护' },
    { key: '在写', value: 'dsh-balance-card · DSH 余额卡片插件', tag: '发布' },
    { key: '在学', value: 'Rust、Tauri 与桌面端交互', tag: '学习' },
  ],
};

/** 初始像素评论（仅作者本人的历史留言；不再预置任何演示用户内容） */
const seedComments = [
  {
    slug: 'anr-studio',
    username: 'Utmotc',
    userTitle: '🧙‍♂️ 代码炼金术师',
    moodTag: '🔥 硬核实用',
    content:
      '把命令行安装器重做成 Tauri 2 + React 状态表后，排查画质预设和替换文件一目了然。欢迎大家体验反馈！',
    createdAt: '2026-11-20 21:15',
  },
  {
    slug: 'loginccitnet',
    username: 'Utmotc',
    userTitle: '🧙‍♂️ 代码炼金术师',
    moodTag: '💡 思路清奇',
    content: '开机静默自动登录校园网的小工具，省去每天弹网页输账号的烦恼。',
    createdAt: '2026-11-23 09:40',
  },
];

mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, JSON.stringify({ posts, site, comments: seedComments }, null, 2), 'utf8');
console.log(`[build-seed] wrote ${posts.length} posts -> ${outFile}`);
for (const post of posts) {
  console.log(`  - ${post.slug} (${post.contentType}, ${post.date}, ${post.body.length} chars)`);
}