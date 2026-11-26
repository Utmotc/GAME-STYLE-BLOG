-- ============================================================================
-- UTMOTC 开源工坊 · PostgreSQL 16 数据库结构
-- 严格对应 docs/PROJECT_ARCHITECTURE_AND_DB_DESIGN.md 中的 10 张核心表，
-- 并按后端实际需求做了两处扩展：
--   1) user_cosmetics_state 增加 RPG 生命/法力、撸猫次数等游戏字段；
--   2) 修正文档 DDL 中 inventory_items / equipped_slots 默认值的笔误。
-- 所有语句幂等，可重复执行。
-- ============================================================================

-- 1. 用户通行证主表 -----------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id              BIGSERIAL PRIMARY KEY,
    username        VARCHAR(32)  NOT NULL UNIQUE,
    display_name    VARCHAR(64)  NOT NULL,
    email           VARCHAR(128) NOT NULL UNIQUE,
    password_hash   VARCHAR(255) NOT NULL,
    role            VARCHAR(16)  NOT NULL DEFAULT 'user',
    status          VARCHAR(16)  NOT NULL DEFAULT 'active',
    avatar_url      VARCHAR(255) NOT NULL DEFAULT '/assets/avatar.svg',
    level           INT          NOT NULL DEFAULT 1,
    exp             INT          NOT NULL DEFAULT 0,
    total_exp       INT          NOT NULL DEFAULT 0,
    gold            INT          NOT NULL DEFAULT 80 CHECK (gold >= 0),
    checkin_streak  INT          NOT NULL DEFAULT 0,
    total_checkins  INT          NOT NULL DEFAULT 0,
    last_login_at   TIMESTAMPTZ,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_users_role   CHECK (role IN ('user', 'admin')),
    CONSTRAINT ck_users_status CHECK (status IN ('active', 'banned')),
    CONSTRAINT ck_users_level  CHECK (level >= 1)
);

CREATE INDEX IF NOT EXISTS idx_users_role_status ON users(role, status);

-- 2. 用户装扮、头衔与地图探索状态表 -------------------------------------------
CREATE TABLE IF NOT EXISTS user_cosmetics_state (
    user_id               BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    custom_title          VARCHAR(64)  NOT NULL DEFAULT '',
    active_special_theme  VARCHAR(32)  NOT NULL DEFAULT '',
    active_weather_fx     VARCHAR(32)  NOT NULL DEFAULT '',
    active_cursor_skin    VARCHAR(32)  NOT NULL DEFAULT '',
    active_avatar_frame   BOOLEAN      NOT NULL DEFAULT FALSE,
    preferred_base_theme  VARCHAR(16)  NOT NULL DEFAULT 'light',
    hp                    INT          NOT NULL DEFAULT 100,
    max_hp                INT          NOT NULL DEFAULT 100,
    mp                    INT          NOT NULL DEFAULT 60,
    max_mp                INT          NOT NULL DEFAULT 60,
    opened_chests         JSONB        NOT NULL DEFAULT '[]'::jsonb,
    inventory_items       JSONB        NOT NULL DEFAULT '["mech-blade","coffee-elixir","cat-bit"]'::jsonb,
    equipped_slots        JSONB        NOT NULL DEFAULT '{"weapon":"mech-blade","armor":"","relic":"","pet":"cat-bit"}'::jsonb,
    achievements          JSONB        NOT NULL DEFAULT '[]'::jsonb,
    petted_cat_count      INT          NOT NULL DEFAULT 0,
    last_cat_pet_date     DATE,
    updated_at            TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 3. 开源项目与普通博客文章统一内容表 -----------------------------------------
CREATE TABLE IF NOT EXISTS posts (
    id              BIGSERIAL PRIMARY KEY,
    slug            VARCHAR(128) NOT NULL UNIQUE,
    content_type    VARCHAR(16)  NOT NULL DEFAULT 'project',
    quest_id        VARCHAR(16)  NOT NULL DEFAULT 'Q-01',
    quest_type      VARCHAR(32)  NOT NULL DEFAULT 'MAIN QUEST',
    title           VARCHAR(200) NOT NULL,
    description     VARCHAR(500) NOT NULL,
    body_markdown   TEXT         NOT NULL DEFAULT '',
    category        VARCHAR(64)  NOT NULL DEFAULT '开源工坊',
    rank            CHAR(1)      NOT NULL DEFAULT 'A',
    difficulty      SMALLINT     NOT NULL DEFAULT 3,
    rec_level       SMALLINT     NOT NULL DEFAULT 1,
    area_cn         VARCHAR(64)  NOT NULL DEFAULT '开源桌面工坊',
    area_en         VARCHAR(64)  NOT NULL DEFAULT 'WORKSHOP',
    boss_id         VARCHAR(64)  NOT NULL DEFAULT 'feature-creep',
    exp_reward      INT          NOT NULL DEFAULT 120,
    gold_reward     INT          NOT NULL DEFAULT 50,
    drop_item_key   VARCHAR(64)  NOT NULL DEFAULT 'rune-reducer',
    drop_item_name  VARCHAR(64)  NOT NULL DEFAULT '开源徽章',
    is_secret       BOOLEAN      NOT NULL DEFAULT FALSE,
    is_published    BOOLEAN      NOT NULL DEFAULT TRUE,
    github_repo_url VARCHAR(255),
    likes_count     INT          NOT NULL DEFAULT 0,
    checkins_count  INT          NOT NULL DEFAULT 0,
    comments_count  INT          NOT NULL DEFAULT 0,
    published_at    DATE         NOT NULL DEFAULT CURRENT_DATE,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_posts_type CHECK (content_type IN ('project', 'article')),
    CONSTRAINT ck_posts_rank CHECK (rank IN ('S', 'A', 'B'))
);

CREATE INDEX IF NOT EXISTS idx_posts_type_published ON posts(content_type, is_published, published_at DESC);

-- 4. 每日签到与漏签补签记录 ---------------------------------------------------
CREATE TABLE IF NOT EXISTS daily_checkins (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    checkin_date    DATE        NOT NULL,
    is_makeup       BOOLEAN     NOT NULL DEFAULT FALSE,
    source          VARCHAR(64) NOT NULL DEFAULT 'modal',
    exp_earned      INT         NOT NULL DEFAULT 0,
    gold_earned     INT         NOT NULL DEFAULT 0,
    streak_after    INT         NOT NULL DEFAULT 1,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_user_daily_checkin UNIQUE (user_id, checkin_date)
);

CREATE INDEX IF NOT EXISTS idx_daily_checkins_date ON daily_checkins(checkin_date);
CREATE INDEX IF NOT EXISTS idx_daily_checkins_user_month ON daily_checkins(user_id, checkin_date DESC);

-- 5. 项目/文章永久打卡记录 -----------------------------------------------------
CREATE TABLE IF NOT EXISTS post_checkins (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    post_id         BIGINT      NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    post_slug       VARCHAR(128) NOT NULL,
    checkin_mode    VARCHAR(32) NOT NULL DEFAULT 'direct',
    exp_earned      INT         NOT NULL DEFAULT 0,
    gold_earned     INT         NOT NULL DEFAULT 0,
    drop_item_name  VARCHAR(64) NOT NULL DEFAULT '',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_user_post_checkin UNIQUE (user_id, post_id)
);

CREATE INDEX IF NOT EXISTS idx_post_checkins_post ON post_checkins(post_id);

-- 6. 项目与文章点赞记录 -------------------------------------------------------
CREATE TABLE IF NOT EXISTS post_likes (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    post_id         BIGINT      NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    post_slug       VARCHAR(128) NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_user_post_like UNIQUE (user_id, post_id)
);

CREATE INDEX IF NOT EXISTS idx_post_likes_post ON post_likes(post_id);

-- 7. 像素心情评论 -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS post_comments (
    id                  BIGSERIAL PRIMARY KEY,
    post_id             BIGINT       NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    post_slug           VARCHAR(128) NOT NULL,
    user_id             BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    user_title_snapshot VARCHAR(64)  NOT NULL DEFAULT '⚡ 开源先锋',
    mood_tag            VARCHAR(32)  NOT NULL DEFAULT '🔥 硬核实用',
    content             VARCHAR(500) NOT NULL,
    status              VARCHAR(16)  NOT NULL DEFAULT 'visible',
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_post_comments_status CHECK (status IN ('visible', 'deleted', 'hidden'))
);

CREATE INDEX IF NOT EXISTS idx_post_comments_post_time ON post_comments(post_id, status, created_at DESC);

-- 8. 功能权限与 UI 主题道具解锁 ------------------------------------------------
CREATE TABLE IF NOT EXISTS user_unlocks (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    unlock_type     VARCHAR(16) NOT NULL,
    item_key        VARCHAR(64) NOT NULL,
    gold_cost       INT         NOT NULL DEFAULT 0,
    unlocked_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_user_unlock_item UNIQUE (user_id, unlock_type, item_key),
    CONSTRAINT ck_user_unlocks_type CHECK (unlock_type IN ('feature', 'cosmetic'))
);

CREATE INDEX IF NOT EXISTS idx_user_unlocks_user ON user_unlocks(user_id);

-- 9. 金币收支流水审计 ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS gold_transactions (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    amount          INT          NOT NULL,
    balance_after   INT          NOT NULL,
    reason          VARCHAR(128) NOT NULL,
    ref_type        VARCHAR(32)  NOT NULL DEFAULT 'system',
    ref_id          VARCHAR(64),
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_gold_tx_user_time ON gold_transactions(user_id, created_at DESC);

-- 10. 站点全局动态参数配置 -----------------------------------------------------
CREATE TABLE IF NOT EXISTS site_configs (
    id              INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    site_name       VARCHAR(64)  NOT NULL DEFAULT 'UTMOTC 开源工坊',
    subtitle        VARCHAR(128) NOT NULL DEFAULT '16-BIT 开源纪事',
    author_name     VARCHAR(64)  NOT NULL DEFAULT 'UTMOTC',
    author_role     VARCHAR(128) NOT NULL DEFAULT '独立开发者 / 开源工具作者',
    location        VARCHAR(128) NOT NULL DEFAULT 'GitHub · 在线',
    github_url      VARCHAR(255) NOT NULL DEFAULT 'https://github.com/Utmotc',
    tagline         VARCHAR(255) NOT NULL DEFAULT '',
    description     TEXT         NOT NULL DEFAULT '',
    author_bio      TEXT         NOT NULL DEFAULT '',
    now_items       JSONB        NOT NULL DEFAULT '[]'::jsonb,
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

INSERT INTO site_configs (id) VALUES (1) ON CONFLICT (id) DO NOTHING;