# 📘 UTMOTC 开源工坊 · 项目现状、后端架构、数据库与 Redis 设计详解

> **文档版本**：v2.0  
> **适用项目**：`UTMOTC 开源工坊` (16-Bit 像素 RPG 个人开源博客与仓库中心)  
> **配套接口文档**：[《后端 RESTful API 接口规范文档 (`BACKEND_API_SPECIFICATION.md`)》](./BACKEND_API_SPECIFICATION.md)

---

## 目录

1. [一、 项目现状与前端完整功能清单](#一-项目现状与前端完整功能清单)
2. [二、 前端“活数据”架构与 API 适配层说明](#二-前端活数据架构与-api-适配层说明)
3. [三、 尚未实现的后端功能与演进设计](#三-尚未实现的后端功能与演进设计)
4. [四、 是否需要数据库？采用什么数据库？](#四-是否需要数据库采用什么数据库)
5. [五、 数据库表结构完整设计 (10 张核心表 SQL DDL)](#五-数据库表结构完整设计-10-张核心表-sql-ddl)
6. [六、 是否需要 Redis？Redis 缓存与分布式锁设计](#六-是否需要-redisredis-缓存与分布式锁设计)
7. [七、 安全防刷、鉴权机制与 1Panel 部署架构建议](#七-安全防刷鉴权机制与-1panel-部署架构建议)

---

## 一、 项目现状与前端完整功能清单

目前整个前端项目已经完成全部 UI 交互闭环、响应式“活数据”改造以及 PC 端与移动端的双端适配。前端已实现的模块如下：

### 1. 顶部 HUD 导航栏与滑落式游戏公告板 (`src/components/Hud.astro`)
- **左侧个人账号区**：
  - 像素头像（支持商铺解锁并佩戴 **`👑 黄金像素皇冠头像框`**）。
  - 账号昵称居中显示于个人专属头衔上方。
  - 独立 **`⭐ 等级`** 徽章。
  - 独立 **`🪙 金币 ▾`** 按钮：点击后从金币按钮下方滑出 **「🪙 最近金币记录」小面板 (`#gold-log-popover`)**，展示最近 15 条金币获取与消耗明细（如：`+80 注册通行证初始赠送`、`+25 每日签到 (连续1天)`、`-30 解锁功能：项目点赞与热度助威`）。
- **居中页面切换区**：`世界` (`/`)、`仓库` (`/posts/`)、`作者` (`/about/`) 三个核心页面居中对齐。
- **右侧功能按钮区**：4 个 `36px` 统一高度与像素边框的快捷按钮：
  1. `📅 每日签到 ▾`：点击从顶部导航栏下方滑落 **签到与项目打卡公告板 (`#checkin-modal`)**。
  2. `🪙 商铺 ▾`：点击从顶部导航栏下方滑落 **金币解锁商铺公告板 (`#shop-modal`)**。
  3. `☀️ 浅色 / 🌙 深色`：一键切换全站日夜主题。
  4. `☰ 菜单`：打开游戏暂停菜单（音效开关、8-Bit BGM 开关、CRT 扫描线开关、重置测试数据、后台入口）。

### 2. 世界页右侧 2D 像素互动小游戏 (`src/scripts/overworld.ts`)
- **`3×` 超采样高清画布**：Canvas 物理分辨率 `1440×810`（逻辑分辨率 `480×270`），配合像素级对齐绘制与描边字体，图标与文字清晰锐利。
- **Delta-Time (`dt`) 帧率归一化移动**：基础移动速度恒定为 `58 px/sec`（冲刺 `92 px/sec`），不受显示器刷新率影响。
- **手绘 8×8 像素矩阵图标 (`MINI_ICONS`)**：内置 `guild`（仓库大厅）、`tower`（作者高塔）、`slime`（签到史莱姆）、`cat`（提交猫）、`key`（秘银宝箱）、`coin`（金币宝箱）、`npc`（向导精灵）7 套逐像素着色矩阵。
- **地图互动闭环**：支持点击地面自动寻路、地标快捷传送、开启 3 个地图宝箱领取金币/秘银钥匙、与野生史莱姆互动完成每日签到。

### 3. 纯账号存档机制与访客操作拦截 (`src/components/AuthGuardModal.astro`)
- **无匿名本地存档**：移除了早期的匿名本地存档，所有用户进度（等级、经验、金币、金币流水、签到日历、项目永久打卡、已解锁权限、已解锁 UI 主题道具、当前佩戴装扮）100% 存储在账号体系中。
- **访客只读浏览 + 精简登录提示框**：未登录状态下可自由浏览世界、仓库、作者三个页面；点击任何交互按钮均会弹出精简提示框 **`🔒 请先登录账号`**，引导跳转 `/login/` 登录或注册（新注册账号默认赠送 **80 金币**）。

### 4. 滑落式金币商铺：网站功能权限 + UI 主题美化道具 (`src/components/ShopModal.astro`)
- 采用**双列独立滚动条**设计（左列与右列各自拥有独立滚动容器，互不干扰，消除底部空白，也不会占满整个屏幕高度）：
  - **左列：🔓 网站交互功能权限（共 4 项，永久解锁）**
    1. `👍 项目点赞与热度助威`（`like-feature`，**30 金币**）
    2. `💬 开源仓库像素评论板`（`comment-feature`，**50 金币**）
    3. `📅 签到日历漏签补签特权`（`makeup-checkin`，**40 金币**，解锁后点击日历漏签日期每次花费 15 金币补签）
    4. `🎨 账号专属炫彩头衔佩戴台`（`title-badge`，**60 金币**，解锁后可在商铺内自由切换佩戴 `💎 开源赞助人`、`🕹️ 16-Bit 头号玩家`、`🧙‍♂️ 代码炼金术师`、`⚡ 开源先锋` 4 款炫彩头衔）
  - **右列：🎨 UI 与主题美化道具（共 4 大类 10 款，解锁后原地一键启用/关闭）**
    1. **🎨 限定主题配色卡带（互斥开关）**：`🟢 复古掌机绿主题卡带 (GameBoy DMG)` (60G)、`🟣 赛博霓虹夜主题卡带 (Cyberpunk)` (80G)、`🟡 琥珀暖阳羊皮卷卡带 (Amber Ink)` (60G)
    2. **❄️ 全屏像素天气粒子（互斥开关）**：`❄️ 开源谷飘雪粒子特效` (50G)、`🌸 像素落樱纷飞特效` (50G)、`✨ 暗夜萤火虫星尘特效` (50G)
    3. **🗡️ 动态像素鼠标皮肤（互斥开关）**：`🗡️ 勇者圣剑像素光标` (40G)、`🐾 提交猫肉垫像素光标` (40G)、`🪄 星辰法杖像素光标` (45G)
    4. **👑 头像框装扮（独立开关）**：`👑 黄金像素皇冠头像框` (70G)

### 5. 仓库与普通博客文章双模式支持 (`/posts/` & `/posts/[...slug]/`)
- **内容类型标识 (`contentType: 'project' | 'article'`)**：
  - 区分 **`📦 开源项目`** 与 **`📝 博客文章`**，在首页卡片、仓库列表、详情页头部、签到面板、后台管理表格中均展示对应颜色的像素类型标签。
  - 仓库大厅支持按 **「全部 / 📦 开源项目 / 📝 博客文章 / 桌面与硬件 / 校园自动化」** 过滤，当某分类暂无内容时展示友好引导提示。
- **吸顶阅读进度条**：在文章详情页向下滚动时，顶部阅读进度条与章节状态栏自动吸顶浮动在 HUD 下方。
- **回合制 Boss 对战打卡**：击败项目 Boss 后立即切换到 **`#battle-victory-panel`（✓ CHECK-IN SUCCESS · 打卡已完成）** 结算界面，展示获得的经验、金币与纪念信物。
- **项目点赞与像素心情评论板**：支持点赞计数、4 种像素心情标签留言、删除评论，以及未解锁时的原地一键金币解锁。

### 6. 后台管理控制台 (`/admin/`)
- 包含 6 大模块：**仪表盘总览**（KPI + 7 日签到柱状图 + 项目打卡热度）、**开源项目与博客文章 CRUD**（支持发布、编辑、删除任意开源项目或普通博客文章）、**签到与打卡监控**、**用户与像素评论管理**、**道具与成就管理**、**站点动态参数设置与 JSON 备份**。

---

## 二、 前端“活数据”架构与 API 适配层说明

为了让前端彻底摆脱“写死静态文本”，项目采用 **响应式活数据存储 (`rpg-engine.ts`) + 标准 RESTful API 客户端适配层 (`api-client.ts`)** 的双层架构：

```mermaid
flowchart LR
    UI["Astro 页面 & DOM 组件\n(data-rpg-* / data-site-*)"] <--> Engine["响应式状态引擎\nsrc/scripts/rpg-engine.ts"]
    Engine <--> Adapter["RESTful API 适配层\nsrc/scripts/api-client.ts"]
    Adapter -- "PUBLIC_ENABLE_REMOTE_API=true" --> Backend["后端 API 服务\n(/api/v1/*)"]
    Adapter -- "默认本地持久化回退" --> LocalDB["浏览器结构化存储\n(Users / Posts / SiteConfig / Likes / Comments)"]
```

1. **站点配置活数据化 (`SiteConfigData`)**：
   - 站点名称 (`[data-site-name]`)、作者昵称 (`[data-site-author]`)、作者角色 (`[data-site-role]`)、所在城市 (`[data-site-location]`)、GitHub 链接 (`[data-site-github]`)、首页标语 (`[data-site-tagline]`)、站点简介 (`[data-site-desc]`)、作者手记 (`[data-site-bio]`)、近期开发动态 (`[data-site-now-list]`) 全部由 `rpg.getSiteConfig()` 动态驱动。
   - 管理员在 `/admin/` 修改并保存站点设置后，前台世界页、仓库页、作者页、页脚无需重新编译即可实时生效。
2. **仓库项目与普通博客文章活数据化 (`ProjectMeta`)**：
   - 内置 Markdown 内容与后台动态新增/编辑/删除的内容在 `rpg.getAllProjects()` 中自动合并去重（支持通过 `rpg.deleteProjectBySlug(slug)` 删除任意内置或自定义条目，通过编辑表单覆盖更新任意条目）。
3. **API 客户端无缝切换 (`src/scripts/api-client.ts`)**：
   - 已封装 `apiClient.auth`、`apiClient.checkins`、`apiClient.posts`、`apiClient.shop`、`apiClient.siteConfig` 五大模块及 JWT Token 注入逻辑。

---

## 三、 尚未实现的后端功能与演进设计

虽然前端已经实现了完整的交互逻辑与本地模拟持久化，但作为一个面向公网多用户正式运营的博客与开源社区站点，以下功能**必须在后端实现**：

| 模块 | 当前前端状态 | 需后端实现的生产级能力 |
| :--- | :--- | :--- |
| **1. 跨设备账号与鉴权** | 账号数据保存在当前浏览器存储中，换设备或清缓存会丢失 | 后端数据库持久化账号；密码使用 **Argon2id / bcrypt** 哈希存储；签发 **JWT Access Token + HttpOnly Refresh Token**；支持 **GitHub OAuth2** 一键登录 |
| **2. 防篡改金币经济系统** | 前端计算金币增减，熟悉浏览器的用户可通过控制台修改本地金币 | 所有金币获取（签到、打卡、宝箱）与消耗（解锁功能、补签、买皮肤）必须在后端**数据库事务 (ACID)** 中校验余额并写入不可篡改的 `gold_transactions` 流水表 |
| **3. 全站共享点赞与评论** | 当前点赞数与评论列表在单浏览器内生效 | 不同访客的点赞数与像素评论在后端数据库汇聚；增加评论 **XSS 过滤、敏感词拦截、IP 频率限制** 与管理员后台审核开关 |
| **4. 文章与项目动态发布** | 后台发布的文章保存在前端动态存储中，SEO 爬虫无法直接抓取新文章静态页 | 后端数据库存储文章 Markdown 正文；前端 Astro 切换为 **SSR / Hybrid 模式**（或后端保存文章时触发 Webhook 自动增量构建静态页），并接入 **S3 / 阿里云 OSS / MinIO** 实现文章插图上传 |
| **5. GitHub 仓库实时数据同步** | 仓库 Star 数、最近更新时间由配置文件提供 | 后端定时任务（Cron）或 GitHub Webhook 自动拉取作者 GitHub 仓库的实时 Star、Fork、Release 版本号与最近 Commit 记录 |

---

## 四、 是否需要数据库？采用什么数据库？

### 1. 结论：**强烈建议并且必须使用关系型数据库**

原因如下：
1. **多表强关联与唯一性约束**：用户账号、每日签到（每人每天唯一）、项目永久打卡（每人每项目永久唯一）、项目点赞（每人每项目唯一）、功能与道具解锁记录，天然具有严格的关系约束。
2. **金币交易的 ACID 事务要求**：当用户点击“消耗 50 金币解锁评论功能”或“消耗 15 金币补签”时，后端必须在同一个数据库事务中执行：`锁定用户行 (SELECT ... FOR UPDATE)` -> `扣减金币 (gold >= price)` -> `插入解锁记录 (user_unlocks)` -> `写入金币流水 (gold_transactions)`。

### 2. 数据库选型对比与推荐

| 维度 | **PostgreSQL 16+（⭐ 首选推荐）** | **MySQL 8.0+（备选方案）** | SQLite 3（仅限单机极简部署） |
| :--- | :--- | :--- | :--- |
| **事务与并发安全性** | 极强，MVCC 与行锁机制成熟，支持 `INSERT ... ON CONFLICT DO NOTHING` | 强，InnoDB 引擎成熟，支持 `INSERT IGNORE` | 写操作全局锁库，高并发签到/点赞易出现 `SQLITE_BUSY` |
| **半结构化扩展能力** | 原生高性能 **`JSONB`** 类型，非常适合存储用户的 RPG 装备槽位、地图宝箱收集进度等扩展字段，且支持对 JSONB 建索引 | 支持 `JSON` 类型，但索引与查询灵活性弱于 PostgreSQL `JSONB` | 仅普通文本 JSON |
| **全文检索能力** | 内置 `pg_trgm` / `zhparser` 中文全文检索，无需额外部署 Elasticsearch 即可实现博客文章搜索 | 需依赖外部搜索引擎或受限的 ngram 全文索引 | 支持 FTS5 |
| **1Panel 面板支持度** | 1Panel 应用商店一键安装，资源占用低（空闲内存 ~60MB） | 1Panel 应用商店一键安装（空闲内存 ~350MB+） | 无需独立进程 |

> [!TIP]
> **最终推荐**：
> - **首选 PostgreSQL 16**：既能用严谨的关系表管理账号、金币流水、签到、文章与评论，又能用 `JSONB` 优雅存储 RPG 游戏的穿戴槽位、地图探索宝箱、成就列表，在 1Panel 服务器上内存占用也比 MySQL 8.0 更低。
> - 如果你的 1Panel 服务器上**已经运行了 MySQL 8.0 实例**，也可以直接复用现有 MySQL 8.0（下方 DDL 同时兼容标准 SQL 设计）。

---

## 五、 数据库表结构完整设计 (10 张核心表 SQL DDL)

### 1. 数据库 ER 关系图

```mermaid
erDiagram
    USERS ||--|| USER_COSMETICS_STATE : "1:1 装扮与RPG扩展状态"
    USERS ||--o{ DAILY_CHECKINS : "1:N 每日签到与补签记录"
    USERS ||--o{ POST_CHECKINS : "1:N 项目/文章永久打卡"
    USERS ||--o{ POST_LIKES : "1:N 项目/文章点赞"
    USERS ||--o{ POST_COMMENTS : "1:N 像素心情评论"
    USERS ||--o{ USER_UNLOCKS : "1:N 已解锁功能与UI道具"
    USERS ||--o{ GOLD_TRANSACTIONS : "1:N 金币收支审计流水"
    POSTS ||--o{ POST_CHECKINS : "1:N 被打卡记录"
    POSTS ||--o{ POST_LIKES : "1:N 被点赞记录"
    POSTS ||--o{ POST_COMMENTS : "1:N 下属评论"
```

### 2. 完整 SQL 建表语句 (PostgreSQL 16 标准 DDL)

```sql
-- ============================================================================
-- 1. 用户通行证主表 (users)
-- ============================================================================
CREATE TABLE users (
    id              BIGSERIAL PRIMARY KEY,
    username        VARCHAR(32)  NOT NULL UNIQUE,          -- 登录用户名 (小写字母/数字)
    display_name    VARCHAR(64)  NOT NULL,                 -- 显示昵称
    email           VARCHAR(128) NOT NULL UNIQUE,          -- 邮箱
    password_hash   VARCHAR(255) NOT NULL,                 -- Argon2id / bcrypt 密码哈希
    role            VARCHAR(16)  NOT NULL DEFAULT 'user',  -- 'user' | 'admin'
    status          VARCHAR(16)  NOT NULL DEFAULT 'active',-- 'active' | 'banned'
    avatar_url      VARCHAR(255) NOT NULL DEFAULT '/assets/avatar.svg',
    level           INT          NOT NULL DEFAULT 1,       -- RPG 等级 (每 100 EXP 升 1 级)
    exp             INT          NOT NULL DEFAULT 0,       -- 当前等级经验值 (0-99)
    total_exp       INT          NOT NULL DEFAULT 0,       -- 累计总经验值
    gold            INT          NOT NULL DEFAULT 80 CHECK (gold >= 0), -- 当前金币余额 (防负数约束)
    checkin_streak  INT          NOT NULL DEFAULT 0,       -- 当前连续签到天数缓存
    total_checkins  INT          NOT NULL DEFAULT 0,       -- 累计签到总天数
    last_login_at   TIMESTAMPTZ,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_role_status ON users(role, status);

-- ============================================================================
-- 2. 用户装扮、头衔与地图探索状态表 (user_cosmetics_state)
-- ============================================================================
CREATE TABLE user_cosmetics_state (
    user_id               BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    custom_title          VARCHAR(64) NOT NULL DEFAULT '', -- 当前佩戴头衔 (如 '💎 开源赞助人')
    active_special_theme  VARCHAR(32) NOT NULL DEFAULT '', -- 'theme-gameboy' | 'theme-cyber' | 'theme-amber' | ''
    active_weather_fx     VARCHAR(32) NOT NULL DEFAULT '', -- 'fx-snow' | 'fx-sakura' | 'fx-fireflies' | ''
    active_cursor_skin    VARCHAR(32) NOT NULL DEFAULT '', -- 'cursor-sword' | 'cursor-paw' | 'cursor-wand' | ''
    active_avatar_frame   BOOLEAN     NOT NULL DEFAULT FALSE, -- 是否佩戴黄金像素皇冠头像框
    preferred_base_theme  VARCHAR(16) NOT NULL DEFAULT 'light', -- 'light' | 'dark'
    opened_chests         JSONB       NOT NULL DEFAULT '[]'::jsonb, -- 已开启的世界地图宝箱 ID 数组
    inventory_items       JSONB       NOT NULL DEFAULT '["mech-keyboard"," blue-goggles"]'::jsonb,
    equipped_slots        JSONB       NOT NULL DEFAULT '{"weapon":"mech-keyboard","armor":"blue-goggles","relic":" coffee-shield","pet":"cat-bit"}'::jsonb,
    achievements          JSONB       NOT NULL DEFAULT '["first-step"]'::jsonb,
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 3. 开源项目与普通博客文章统一内容表 (posts)
-- ============================================================================
CREATE TABLE posts (
    id              BIGSERIAL PRIMARY KEY,
    slug            VARCHAR(128) NOT NULL UNIQUE,          -- URL 唯一标识 (如 'anr-studio', 'tauri-notes')
    content_type    VARCHAR(16)  NOT NULL DEFAULT 'project', -- 'project' (📦开源项目) | 'article' (📝博客文章)
    quest_id        VARCHAR(16)  NOT NULL,                 -- 编号 (如 'Q-01', 'A-01')
    quest_type      VARCHAR(32)  NOT NULL DEFAULT 'MAIN QUEST', -- 'MAIN QUEST' | 'CRAFT QUEST' | 'LORE QUEST'
    title           VARCHAR(200) NOT NULL,                 -- 标题
    description     VARCHAR(500) NOT NULL,                 -- 列表卡片摘要
    body_markdown   TEXT         NOT NULL,                 -- Markdown / MDX 完整正文
    category        VARCHAR(64)  NOT NULL,                 -- 技术分类 (如 'Tauri / React', '技术随笔')
    rank            CHAR(1)      NOT NULL DEFAULT 'A',     -- 评级 'S' | 'A' | 'B'
    difficulty      SMALLINT     NOT NULL DEFAULT 4,       -- 难度星级 1-5
    rec_level       SMALLINT     NOT NULL DEFAULT 1,       -- 推荐等级
    area_cn         VARCHAR(64)  NOT NULL DEFAULT '开源桌面工坊',
    area_en         VARCHAR(64)  NOT NULL DEFAULT 'WORKSHOP',
    boss_id         VARCHAR(64)  NOT NULL DEFAULT 'feature-creep',
    exp_reward      INT          NOT NULL DEFAULT 150,     -- 永久打卡奖励经验值
    gold_reward     INT          NOT NULL DEFAULT 60,      -- 永久打卡奖励金币数
    drop_item_key   VARCHAR(64)  NOT NULL DEFAULT 'rune-reducer',
    drop_item_name  VARCHAR(64)  NOT NULL DEFAULT '开源徽章',
    is_secret       BOOLEAN      NOT NULL DEFAULT FALSE,   -- 是否为隐藏内容 (需秘银钥匙解锁)
    is_published    BOOLEAN      NOT NULL DEFAULT TRUE,    -- 是否公开展示
    github_repo_url VARCHAR(255),                          -- 关联的 GitHub 仓库地址 (仅 project 类型)
    likes_count     INT          NOT NULL DEFAULT 0,       -- 点赞总数冗余计数
    checkins_count  INT          NOT NULL DEFAULT 0,       -- 永久打卡总人数冗余计数
    comments_count  INT          NOT NULL DEFAULT 0,       -- 评论总数冗余计数
    published_at    DATE         NOT NULL DEFAULT CURRENT_DATE,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_posts_type_published ON posts(content_type, is_published, published_at DESC);

-- ============================================================================
-- 4. 用户每日签到与漏签补签记录表 (daily_checkins)
--    核心规则：每个账号每天只能有一条记录 (UNIQUE (user_id, checkin_date))
-- ============================================================================
CREATE TABLE daily_checkins (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    checkin_date    DATE        NOT NULL,                  -- 签到所属自然日 (YYYY-MM-DD)
    is_makeup       BOOLEAN     NOT NULL DEFAULT FALSE,    -- FALSE=当日正常签到, TRUE=消耗金币漏签补签
    source          VARCHAR(32) NOT NULL DEFAULT 'modal',  -- 'modal' | 'slime_battle' | 'admin_manual'
    exp_earned      INT         NOT NULL DEFAULT 45,
    gold_earned     INT         NOT NULL DEFAULT 25,       -- 补签时此项为 0，且扣减 15 金币
    streak_after    INT         NOT NULL DEFAULT 1,        -- 本次签到后的连续签到天数
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_user_daily_checkin UNIQUE (user_id, checkin_date)
);

CREATE INDEX idx_daily_checkins_date ON daily_checkins(checkin_date);
CREATE INDEX idx_daily_checkins_user_month ON daily_checkins(user_id, checkin_date DESC);

-- ============================================================================
-- 5. 开源项目与博客文章永久打卡记录表 (post_checkins)
--    核心规则：每个账号每个项目/文章永久限打卡 1 次 (UNIQUE (user_id, post_id))
-- ============================================================================
CREATE TABLE post_checkins (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    post_id         BIGINT      NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    post_slug       VARCHAR(128) NOT NULL,
    checkin_mode    VARCHAR(32) NOT NULL DEFAULT 'direct', -- 'direct' (直接打卡) | 'boss_battle' (互动对战打卡)
    exp_earned      INT         NOT NULL,
    gold_earned     INT         NOT NULL,
    drop_item_name  VARCHAR(64) NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_user_post_checkin UNIQUE (user_id, post_id)
);

CREATE INDEX idx_post_checkins_post ON post_checkins(post_id);

-- ============================================================================
-- 6. 项目与文章点赞记录表 (post_likes)
--    核心规则：需先解锁 'like-feature'，每账号每项目限赞 1 次
-- ============================================================================
CREATE TABLE post_likes (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    post_id         BIGINT      NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    post_slug       VARCHAR(128) NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_user_post_like UNIQUE (user_id, post_id)
);

CREATE INDEX idx_post_likes_post ON post_likes(post_id);

-- ============================================================================
-- 7. 开源仓库像素心情评论表 (post_comments)
--    核心规则：需先解锁 'comment-feature' (50 金币)
-- ============================================================================
CREATE TABLE post_comments (
    id                  BIGSERIAL PRIMARY KEY,
    post_id             BIGINT       NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    post_slug           VARCHAR(128) NOT NULL,
    user_id             BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    user_title_snapshot VARCHAR(64)  NOT NULL DEFAULT '⚡ 开源先锋', -- 发表评论时佩戴的头衔快照
    mood_tag            VARCHAR(32)  NOT NULL DEFAULT '🔥 硬核实用', -- '🔥 硬核实用' | '🎨 像素美学' | '💡 学到了' | '🐛 捉虫反馈'
    content             VARCHAR(500) NOT NULL,
    status              VARCHAR(16)  NOT NULL DEFAULT 'visible',    -- 'visible' | 'deleted' | 'hidden'
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_post_comments_post_time ON post_comments(post_id, status, created_at DESC);

-- ============================================================================
-- 8. 用户金币解锁权限与 UI 主题美化道具表 (user_unlocks)
--    统一记录商铺左列 (网站功能权限) 与右列 (UI 主题道具) 的永久解锁凭证
-- ============================================================================
CREATE TABLE user_unlocks (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    unlock_type     VARCHAR(16) NOT NULL,                  -- 'feature' (网站功能权限) | 'cosmetic' (UI主题美化道具)
    item_key        VARCHAR(64) NOT NULL,                  -- 如 'like-feature', 'theme-gameboy', 'fx-snow', 'frame-crown'
    gold_cost       INT         NOT NULL,                  -- 解锁时花费的金币
    unlocked_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_user_unlock_item UNIQUE (user_id, unlock_type, item_key)
);

CREATE INDEX idx_user_unlocks_user ON user_unlocks(user_id);

-- ============================================================================
-- 9. 金币收支流水审计表 (gold_transactions)
--    供顶部导航栏「🪙 最近金币记录」小面板查询，以及后台防作弊审计
-- ============================================================================
CREATE TABLE gold_transactions (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    amount          INT          NOT NULL,                 -- 正数表示获得 (+25)，负数表示消耗 (-50)
    balance_after   INT          NOT NULL,                 -- 变动后的账户金币余额
    reason          VARCHAR(128) NOT NULL,                 -- 如 '每日签到 (连续3天)', '解锁功能：开源仓库像素评论板'
    ref_type        VARCHAR(32)  NOT NULL DEFAULT 'system',-- 'register' | 'daily_checkin' | 'makeup_checkin' | 'post_checkin' | 'unlock_feature' | 'unlock_cosmetic' | 'chest' | 'admin_grant'
    ref_id          VARCHAR(64),                           -- 关联的业务 ID 或 slug
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_gold_tx_user_time ON gold_transactions(user_id, created_at DESC);

-- ============================================================================
-- 10. 站点全局动态参数配置表 (site_configs)
--     单行配置表 (id = 1)，对应后台管理「⚙️ 站点参数设置」
-- ============================================================================
CREATE TABLE site_configs (
    id              INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    site_name       VARCHAR(64)  NOT NULL DEFAULT 'UTMOTC 开源工坊',
    author_name     VARCHAR(64)  NOT NULL DEFAULT 'UTMOTC',
    author_role     VARCHAR(128) NOT NULL DEFAULT '全栈工具制造者 · 开源工匠',
    location        VARCHAR(128) NOT NULL DEFAULT 'GitHub · 开源大陆',
    github_url      VARCHAR(255) NOT NULL DEFAULT 'https://github.com/UTMOTC',
    tagline         VARCHAR(255) NOT NULL DEFAULT '把想法做成能跑起来的小工具，把仓库写成可以慢慢读的章节',
    description     TEXT         NOT NULL,
    author_bio      TEXT         NOT NULL,
    now_items       JSONB        NOT NULL DEFAULT '[]'::jsonb, -- 近期开发动态数组 [{key, value}]
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
```

---

## 六、 是否需要 Redis？Redis 缓存与分布式锁设计

### 1. 是否需要 Redis？
- **起步阶段（日活 DAU < 500，单机部署）**：**可选**。仅凭 PostgreSQL 16 的唯一索引与行级锁即可支撑全部业务。
- **正式运营阶段（日活 DAU > 500，或需要高并发防刷、秒级响应）**：**强烈建议引入 Redis 7.x**。原因如下：
  1. **防止并发连点刷金币（分布式锁）**：用户在弱网下快速双击“每日签到”或“项目打卡”按钮时，Redis `SET NX EX` 可以毫秒级拦截重复请求，避免多次进入数据库事务。
  2. **签到日历与连续签到天数高频读取**：顶部 HUD 与签到公告板每次打开都要计算连续签到天数与当月签到状态，使用 Redis Bitmap / Hash 缓存可将查询耗时降至 `< 1ms`。
  3. **JWT 登录态吊销与管理员封禁即时生效**：管理员在后台点击“封禁用户”后，将被封禁用户的 `user_id` 写入 Redis 黑名单，无需等待 JWT 过期即可在网关层立即拦截该用户的所有请求。
  4. **评论与登录接口防爆破限流 (Rate Limiting)**：防止恶意脚本刷评论或暴力破解密码。

### 2. Redis 6 大核心 Key 设计规范

| 序号 | 业务场景 | Redis Key 命名规范 | 数据结构 | TTL 过期时间 | 说明与用法 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | **每日签到/项目打卡防重分布式锁** | `utmotc:lock:checkin:{userId}` | `STRING` | `5 秒` | `SET utmotc:lock:checkin:101 1 NX EX 5`，防止并发请求同时触发签到发金币 |
| **2** | **用户月度签到日历 Bitmap** | `utmotc:checkin:bm:{userId}:{yyyyMM}` | `BITMAP` | `90 天` | `SETBIT key (day-1) 1`；`BITCOUNT` 秒级统计当月签到天数，单用户每月仅占 4 字节 |
| **3** | **项目/文章点赞计数器与已赞集合** | `utmotc:post:likes:{slug}` | `SET` | 永久 (定期落库) | 存放已点赞的 `userId`；`SISMEMBER` 判断当前用户是否已赞，`SCARD` 获取总赞数 |
| **4** | **仓库项目打卡热度排行榜** | `utmotc:rank:post_checkins` | `ZSET` | 永久 | `ZINCRBY utmotc:rank:post_checkins 1 {slug}`，供后台仪表盘与热门项目实时排序 |
| **5** | **站点全局配置与文章列表缓存** | `utmotc:cache:site_config` / `utmotc:cache:posts_list` | `STRING` (JSON) | `1 小时` | 后台修改站点参数或发布新文章时主动 `DEL` 刷新缓存 |
| **6** | **API 接口滑动窗口限流 & 封禁黑名单** | `utmotc:rl:comment:{userId}` / `utmotc:ban:users` | `STRING` / `SET` | `60 秒` / 永久 | 限制每个账号每分钟最多发表 3 条评论；`SISMEMBER utmotc:ban:users {userId}` 拦截封禁账号 |

---

## 七、 安全防刷、鉴权机制与 1Panel 部署架构建议

### 1. 生产环境安全设计要点
1. **前后端权限双重校验**：
   - 前端已实现 `rpg.requireAuth()` 与 `rpg.hasFeature('comment-feature')` UI 拦截；
   - **后端接口绝不能信任前端传来的金币数或权限状态**：例えば调用 `POST /api/v1/posts/:slug/comments` 时，后端必须查询 `user_unlocks` 表确认该 `user_id` 确实拥有 `comment-feature` 记录后才允许写入评论。
2. **管理员接口隔离**：
   - 所有 `/api/v1/admin/*` 接口必须通过中间件校验 JWT 中的 `role === 'admin'`，并二次核验数据库/Redis 中的用户状态。
3. **XSS 与 Markdown 注入防护**：
   - 用户像素评论 (`post_comments.content`) 仅允许纯文本与 Emoji，入库前与前端渲染时均需转义 `<`、`>`、`&`。

### 2. 基于 1Panel 的推荐部署拓扑

由于当前工作目录位于 `1Panel` 环境下，推荐使用 1Panel 的 **OpenResty (Nginx) + Node.js/Go 容器 + PostgreSQL 16 + Redis 7** 架构：

```mermaid
flowchart TD
    Client["用户浏览器 (PC / Mobile)"] --> Nginx["1Panel OpenResty / Nginx\n(HTTPS / Gzip / 静态资源缓存)"]
    Nginx -- "/ (静态页面与像素素材)" --> Dist["前端构建产物\nyanbian/dist/"]
    Nginx -- "/api/v1/*" --> API["后端 API 服务\n(Go Gin / Node.js Fastify / Rust Axum)"]
    API --> Redis[("Redis 7\n(签到锁 / 点赞缓存 / 限流)")]
    API --> PG[("PostgreSQL 16\n(10 张核心业务表)")]
```
