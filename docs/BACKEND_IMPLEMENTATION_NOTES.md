# 🛠️ 后端实现说明与生产部署手册（v1.0）

> 配套文档：
> - 设计文档：[`docs/PROJECT_ARCHITECTURE_AND_DB_DESIGN.md`](./PROJECT_ARCHITECTURE_AND_DB_DESIGN.md)
> - 接口规范：[`docs/BACKEND_API_SPECIFICATION.md`](./BACKEND_API_SPECIFICATION.md)
>
> 本文记录**实际落地**的后端实现、与设计文档的差异、以及本项目在 1Panel 服务器上的真实部署方式。

---

## 一、结论：这个项目需要前后端分离

对照前端源码与两份设计文档逐项核对后，结论明确：**必须做前后端分离，且必须引入关系型数据库**。

判断依据（全部来自现有代码的实际行为）：

| 需求 | 前端现状（`src/scripts/rpg-engine.ts`） | 为什么必须上后端 |
| :--- | :--- | :--- |
| 账号与进度 | 全部存在 `localStorage` 的 `utmotc_users_v1` 中，密码明文比对（`user.password !== passwordInput`） | 换设备/清缓存即丢失；明文密码不可接受；需要跨设备云存档 |
| 金币经济 | `gainGold / gainExp` 由浏览器计算并直接写本地 | 控制台可随意改金币、改等级、改解锁状态，社区站点的经济系统完全不可信 |
| 印章级唯一约束 | 前端用数组 `includes()` 粗略去重 | 每日签到、每项目永久打卡、每账号点赞都需要数据库唯一索引 + 事务保证 |
| 点赞 / 评论 | `utmotc_project_likes_v1` / `utmotc_project_comments_v1` 仅存单浏览器 | 全站用户看不到彼此的点赞数与评论，社区属性不成立 |
| 后台 CMS | 后台“发布文章”只写入当前浏览器 | 作者发布的内容其他访客永远看不到 |
| 站点参数 | `data-site-*` 从本地配置读取 | 管理员改了站名/标语，只有管理员自己的浏览器生效 |

同时，前端**已经预留了标准适配层** `src/scripts/api-client.ts`（统一 `ApiResponse<T>`、JWT Bearer、5 大模块），并且 `docs/BACKEND_API_SPECIFICATION.md` 已经定义了完整的 RESTful 契约，因此按契约补齐后端即可无缝接入，无需重做 UI。

---

## 二、实际技术选型

| 层 | 选型 | 说明 |
| :--- | :--- | :--- |
| 运行时 | **Node.js 22 LTS（ESM）** | 服务器无 Node 时通过镜像安装到 `/opt/node22` |
| Web 框架 | **Node 内置 `http` + 自研极简路由** | 仅一个运行期依赖 `pg`，降低 1 核小内存机器的依赖与故障面 |
| 数据库 | **PostgreSQL 16.15** | 按设计文档首选方案；本机实测常驻内存约 60–80MB，远低于 MySQL 8 的 350MB+ |
| 缓存 / 分布式锁 | **未启用 Redis（README 已标注为可选）** | 起步阶段 DAU 远低于 500；改用 PostgreSQL 行锁 + 唯一约束 + 进程内滑动窗口限流，见第六节 |
| 鉴权 | **HS256 JWT（7 天）** + `Authorization: Bearer` | Token 由前端存 `localStorage`；每次请求都会回查数据库账号状态，封禁立即生效 |
| 口令哈希 | **scrypt（N=16384, r=8, p=1）**，`node:crypto` 内置 | 内存困难型 KDF，等价于 Argon2id 的防 GPU 爆破目标，零原生依赖（无需 node-gyp） |
| 静态前端 | Astro 5 静态构建产物 | 由 1Panel OpenResty 直接托管，API 走同源 `/api/v1` 反向代理 |

---

## 三、目录与代码结构

```text
yanbian/
├── server/                         # 后端（独立部署单元）
│   ├── package.json                # 仅依赖 pg
│   ├── .env.example                # 环境变量模板
│   ├── sql/schema.sql              # 10 张核心表 DDL（幂等）
│   ├── seed/posts.json             # 由 Markdown + site.ts 生成的种子数据
│   ├── scripts/build-seed.mjs      # 从 src/content/posts/*.md 生成 seed/posts.json
│   ├── src/
│   │   ├── config.js               # 环境变量与限流参数
│   │   ├── db.js                   # pg Pool / 事务封装
│   │   ├── http.js                 # 路由、统一信封、错误码、限流、XSS 转义
│   │   ├── auth.js                 # scrypt 口令、JWT 签发校验、角色守卫
│   │   ├── catalog.js              # 商品/道具/宝箱/经济参数唯一权威
│   │   ├── economy.js              # 金币流水、经验升级、连续签到计算
│   │   ├── state.js                # SaveState 装配 + 站点配置读写
│   │   ├── migrate.js / seed.js    # 建表 / 种子导入（可 import，供测试复用）
│   │   ├── server.js               # HTTP 服务入口
│   │   └── routes/                 # auth / checkins / posts / shop / site / admin / game
│   └── tests/                      # node:test 集成测试（真实 PostgreSQL）
├── src/scripts/api-client.ts       # 前端 API 适配层（同源 / 跨域 / 运行时注入三种模式）
├── src/scripts/rpg-engine.ts       # 远程状态层：bootstrap / applyRemoteState / 远程动作分支
└── tools/                          # 本地开发工具（不部署）
    ├── dev-static-server.mjs       # 静态站 + /api 代理，本地联调用
    └── e2e-check.mjs               # 真实 Chrome Headless 端到端验收
```

---

## 四、数据模型

与设计文档的 10 张表保持一致：

`users`、`user_cosmetics_state`、`posts`、`daily_checkins`、`post_checkins`、`post_likes`、`post_comments`、`user_unlocks`、`gold_transactions`、`site_configs`。

实现时做了两处合理修正（已在 `schema.sql` 注释中标注）：

1. `user_cosmetics_state` 增补 `hp / max_hp / mp / max_mp / petted_cat_count / last_cat_pet_date`，用于承接前端 HUD 的生命法力与“每日撸猫”奖励，避免这些 RPG 字段散落到浏览器本地。
2. 修正设计文档 DDL 中 `inventory_items`、`equipped_slots` 默认值的笔误（`" blue-goggles"`、`" coffee-shield"` 前导空格）。

关键约束（全部落到数据库层）：

- `UNIQUE (user_id, checkin_date)`：每人每天最多签到一次；
- `UNIQUE (user_id, post_id)`（`post_checkins`）：每账号每项目永久打卡一次；
- `UNIQUE (user_id, post_id)`（`post_likes`）：每账号每项目点一次赞；
- `UNIQUE (user_id, unlock_type, item_key)`：功能/道具唯一解锁凭证；
- `gold >= 0` + 条件更新 `WHERE gold + $1 >= 0`：金币永远不会被扣成负数。

---

## 五、接口清单（实际实现）

统一信封：`{ code, message, data, timestamp }`；业务码见接口规范文档。全部路径以 `/api/v1` 开头。

### 公开接口

| 方法 | 路径 | 说明 |
| :--- | :--- | :--- |
| GET | `/health` | 健康检查（systemd / 监控探活用） |
| GET | `/site/config` | 站点全局参数（前台 `data-site-*` 数据源） |
| GET | `/posts` | 项目/文章列表，支持 `?contentType=project\|article&category=`；带 Token 时附带 `hasCheckedIn / hasLiked` |
| GET | `/posts/:slug` | 单篇详情（含 `body` 正文，供后台编辑与动态阅读器） |
| GET | `/posts/likes` | 全站点赞数 map + 当前账号已赞集合 |
| GET | `/posts/:slug/comments` | 像素评论列表（仅 `visible`） |
| POST | `/auth/register` | 注册即赠 100 金币（与前端文案一致），写入流水 |
| POST | `/auth/login` | 账号/邮箱登录，签发 JWT |

### 账号与业务接口（需 Bearer Token）

| 方法 | 路径 | 说明 |
| :--- | :--- | :--- |
| GET | `/auth/me` | 返回 `{ user, state }`，`state` 为完整 `SaveState` |
| GET | `/account/gold-logs?limit=15` | 金币流水（HUD 金币面板） |
| POST | `/account/change-password` | 个人资料页修改密码：校验原密码、scrypt 重新哈希、返回续期 JWT（10 分钟内最多 5 次） |
| GET | `/checkins/summary` | 签到日历/连续天数统计 |
| POST | `/checkins/daily` | 每日签到：+60 经验 / +（30 + min(30, 连续 × 5)）金币 |
| POST | `/checkins/makeup` | 漏签补签：需 `makeup-checkin`，-15 金币 / +40 经验 |
| POST | `/posts/:slug/checkin` | 项目永久打卡（`mode: direct \| boss_battle`） |
| POST | `/posts/:slug/like` | 点赞/取消点赞（需 `like-feature`，首次点赞 +15 经验） |
| POST | `/posts/:slug/comments` | 发表评论（需 `comment-feature`，+20 经验，每分钟 3 条限流） |
| DELETE | `/comments/:id` | 删除评论（作者本人或管理员） |
| GET | `/shop/catalog` | 功能权限 / 主题道具 / 头衔目录 |
| POST | `/shop/features/unlock` | 解锁功能权限（文档别名 `/shop/unlock-feature` 同样可用） |
| PUT | `/shop/titles/select` | 切换佩戴头衔（需 `title-badge`） |
| POST | `/shop/cosmetics/toggle` | 解锁/开关主题道具（同类互斥） |
| POST | `/game/chests/:id/open` | 开启地图宝箱（账号内永久一次） |
| POST | `/game/items/:id/buy` | 兑换道具（服务端定价扣费） |
| POST | `/game/items/:id/equip` | 穿戴/使用道具 |
| POST | `/game/interact` | 与提交猫互动（每日一次奖励） |
| POST | `/game/secret-unlock` | 消耗 40 金币解锁隐藏内容并获得密钥 |
| PUT | `/rpg/state` | 同步生命/法力、装备槽、成就等非货币字段（服务端校验白名单） |

### 后台接口（需 `role = admin`）

| 方法 | 路径 | 说明 |
| :--- | :--- | :--- |
| GET | `/admin/dashboard` | KPI、近 7 日签到趋势、项目打卡热度、最近评论 |
| GET | `/admin/users` | 全部账号 + 签到/打卡/解锁明细（后台审计表） |
| PATCH | `/admin/users/:username` | `grantGold / setGold / status / unlockAllFeatures / toggleTodayCheckin / resetProjectCheckins / grantItem / setRole`（`setRole` 用于把普通账号提升为管理员或降级，禁止修改自己的角色，且至少保留一名管理员） |
| GET | `/admin/posts` | 全部内容（含未发布、含正文） |
| POST | `/admin/posts` | 新建或按 slug 覆盖（后台发布/编辑） |
| PUT | `/admin/posts/:slug` | 局部更新 |
| DELETE | `/admin/posts/:slug` | 删除内容（级联评论/打卡/点赞） |
| GET | `/admin/comments` | 全站评论审计（含已删除状态） |
| PUT | `/admin/site/config` | 保存站点参数（前台立即生效） |
| GET | `/admin/export` | 全站数据 JSON 备份 |

---

## 六、安全与风控实现说明

1. **金币权威化**：所有金币变动都在 `changeGold()` 中完成 —— 条件更新校验余额、写入 `gold_transactions` 流水、返回余额；前端 `gainGold/gainExp` 在远程模式下**直接忽略并打印告警**，无法再凭空造币。
2. **事务与并发**：签到、打卡、解锁、点赞均使用 `BEGIN ... SELECT ... FOR UPDATE ... COMMIT`，配合唯一索引，弱网连点只会得到 `40901`，不会重复发奖。
3. **封禁即时生效**：每个带 Token 的请求都会回查 `users.status`，管理员点击封禁后，旧 Token 立即返回 `40302`。
4. **XSS**：评论入库前清洗控制字符并转义 `< >`，前端渲染时再做一次 `< >` 转义；`content` 长度 ≤ 300。
5. **限流（替代 Redis）**：进程内滑动窗口，按 IP / 账号限制登录（10 次/分）、注册（6 次/分）、评论（3 次/分）、签到与解锁（防连点）。单机部署下与 Redis 方案效果一致。
6. **口令**：scrypt + 每用户随机盐 + `timingSafeEqual` 定时安全比较，数据库只存派生值。
7. **接口隔离**：`/admin/*` 全部经 `requireAdmin` 中间件；JWT 中的角色只作为提示，权限以数据库最新 `role` 为准。
8. **统一错误信封**：任何异常都会转换为 `{ code, message, data }` 并落日志，不会把 SQL / 堆栈泄露给前端。

> Redis 相关设计（签到 Bitmap、点赞 Set、热度 ZSET、站点缓存、封禁黑名单）已在设计文档中保留。当 DAU > 500 或需要多实例部署时，可按文档第六节接入 Redis，`allowRequest()` 与 `buildSaveState()` 是最小的替换点。

---

## 七、前端接入方式

前端适配层 `src/scripts/api-client.ts` 支持三种开关，优先级从高到低：

1. 运行时注入：`window.__UTMOTC_API_BASE__ = ''`（同源）或 `'https://api.example.com'`（跨域）；
2. 构建时 `.env`：`PUBLIC_ENABLE_REMOTE_API=true`（同源，本项目的生产配置）；
3. 构建时 `.env`：`PUBLIC_API_BASE_URL=https://api.example.com`（跨域）。

三者都未配置时，前端退回本地 `localStorage` 模式（仅供纯静态预览，无后端）。

进入远程模式后：

- 页面加载：`rpg.bootstrapRemote()` 拉取站点配置、项目列表、点赞数、评论，并在有 Token 时调用 `/auth/me` 覆盖本地镜像；
- 所有账号动作（签到/打卡/点赞/评论/解锁/买道具/开宝箱/撸猫）改为调用后端接口，以服务端返回的权威 `SaveState` 回写 UI；
- 后台控制台通过 `rpg.loadAdminData()` 读取 `/admin/dashboard|users|comments|posts`，所有管理动作调用对应写接口。

---

## 八、生产部署（1Panel + OpenResty + PostgreSQL 16）

### 1. 服务器现状（本次部署环境）

| 项 | 值 |
| :--- | :--- |
| 公网入口 | `https://example.com`（1Panel 静态站点，站点目录 `/srv/www/example.com/index`） |
| OpenResty | 1Panel 容器 `<openresty-container>`（`network_mode: host`，因此可直接反代宿主机 `127.0.0.1`） |
| 后端目录 | `/srv/yanbian/api`（systemd 服务 `yanbian-api`） |
| 数据库 | 本机 PostgreSQL 16.15，库 `yanbian`，角色 `yanbian` |
| 监听 | 后端仅监听 `127.0.0.1:3100`，不暴露公网端口 |

### 2. 首次部署步骤

```bash
# 1) 安装运行时（已安装可跳过）
apt-get install -y postgresql postgresql-contrib xz-utils
# Node 22（国内镜像）解压到 /opt/node22，并软链到 /usr/local/bin/{node,npm}

# 2) 数据库
sudo -u postgres psql -c "CREATE ROLE yanbian LOGIN PASSWORD '***';"
sudo -u postgres psql -c "CREATE DATABASE yanbian OWNER yanbian ENCODING 'UTF8';"

# 3) 代码
mkdir -p /srv/yanbian/api && tar -xzf yanbian-api.tar.gz -C /srv/yanbian/api
cd /srv/yanbian/api && npm install --omit=dev

# 4) 环境变量（.env，权限 600）
cat > .env <<'EOF'
HOST=127.0.0.1
PORT=3100
DATABASE_URL=postgres://yanbian:***@127.0.0.1:5432/yanbian
JWT_SECRET=<64 位随机串>
APP_TIMEZONE=Asia/Shanghai
# 作者专属管理员账号（唯一预置账号）
SEED_ADMIN_USERNAME=Utmotc
SEED_ADMIN_PASSWORD=<作者密码>
SEED_ADMIN_EMAIL=admin@example.com
# 不创建任何演示/体验账号（留空即关闭）
SEED_DEMO_USERNAME=
SEED_DEMO_PASSWORD=
EOF

# 5) 建表 + 导入种子（Markdown 文章、站点配置、初始账号、初始评论）
node src/migrate.js
node src/seed.js

# 6) systemd
systemctl daemon-reload && systemctl enable --now yanbian-api
```

### 3. OpenResty 反向代理

站点配置 `/etc/openresty/conf.d/example.com.conf` 内新增：

```nginx
location /api/ {
    proxy_pass http://127.0.0.1:3100;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 30s;
    proxy_buffering off;
    client_max_body_size 1m;
}
```

然后 `docker exec <openresty-container> nginx -t && docker exec <openresty-container> nginx -s reload`。

> 备份：本次部署已把修改前的配置保存为 `/srv/yanbian/nginx-example.com.conf.bak`。

### 4. 构建并发布前端

```bash
# 本地（项目根目录）
PUBLIC_ENABLE_REMOTE_API=true node ./node_modules/astro/astro.js build
# 产物 dist/ 同步到服务器的站点目录
```

### 5. 日常运维

```bash
systemctl status yanbian-api        # 查看状态
journalctl -u yanbian-api -n 100    # 查看日志
systemctl restart yanbian-api       # 重启
sudo -u postgres pg_dump yanbian > backup_$(date +%F).sql   # 备份数据库
```

> **内存说明**：该 1 核 / 3.5GB 实例部署前可用内存已不足 600MB，新增 PostgreSQL（约 60MB）与 Node（约 40–46MB）后余量很小，因此额外创建了 **1GB swapfile**（`/swapfile`，`vm.swappiness=10`）作为 OOM 兜底，并为 `yanbian-api` 设置了 `MemoryMax=384M`。
>
> - 查看：`swapon --show`、`free -m`
> - 关闭：`swapoff /swapfile && sed -i '/^\/swapfile/d' /etc/fstab`
>
> **1Panel 配置注意**：`/api/` 反向代理写在站点配置文件 `/etc/openresty/conf.d/example.com.conf` 中，该文件由 1Panel 管理。若之后在 1Panel 面板里修改该站点的「反向代理/配置文件」并保存，可能会覆盖掉这段 `location /api/`，保存后请确认该段仍存在（备份位于 `/srv/yanbian/nginx-example.com.conf.bak`）。

---

## 九、自动化测试

### 1. 后端集成测试（真实 PostgreSQL，26 个用例）

```bash
cd server
TEST_DATABASE_URL=postgres://yanbian:***@127.0.0.1:5432/yanbian_test \
JWT_SECRET=any-long-random-string ALLOW_DB_RESET=true npm test
```

覆盖：注册/登录/封禁、JWT 篡改、每日签到与重复拦截、补签权限与未来日期、项目打卡唯一性、点赞开关、评论解锁/转义/限流/删除权限、商铺扣费与余额不足、头衔、金币流水排序、后台仪表盘/用户管理/内容 CRUD/站点配置、宝箱单次开启、道具余额校验、审计导出，以及**前后端价格与等级曲线一致性**的源码比对测试（`tests/catalog.test.js`）。

### 2. 前端端到端验收（真实 Chrome Headless + CDP，25 项断言）

```bash
# 1) 启动后端（指向测试库）与本地静态服务
node server/src/server.js                       # 监听 3101
node tools/dev-static-server.mjs dist 8080      # 静态站 + /api 反代
# 2) 跑验收
node tools/e2e-check.mjs
```

覆盖：访客态、注册赠送 100 金币、HUD 与后端账号一致、详情页点赞数/评论来自数据库、项目打卡 +80 金币、解锁点赞并计数 +1、解锁评论并发表、商铺购买主题卡带即时生效、刷新后持久化、控制台零异常。

---

## 十、与设计文档的差异与取舍

| 设计文档 | 实际实现 | 原因 |
| :--- | :--- | :--- |
| 首选 PostgreSQL 16 | ✅ 采用 | 与文档一致；实测内存占用低，适合 1 核 3.5GB 机器 |
| Redis 7 缓存/分布式锁 | ❌ 暂不启用 | 文档明确“起步阶段可选”；单机 + PG 行锁已满足；避免在小内存机器上多一个常驻进程 |
| Argon2id / bcrypt | ✅ 改用 scrypt | 同为内存困难 KDF，零原生依赖，避免 node-gyp 编译失败风险 |
| 金币/奖励数值（+80 注册、+45 经验签到等） | ✅ 以前端实际 UI 文案为准（+100 注册、+60 经验签到、+40 经验补签、+15 经验点赞、+20 经验评论、主题道具 35~55 金币） | 前端是已经交付的产品，后端必须让页面上的数字与结算一致；`tests/catalog.test.js` 会直接比对前端源码，防止两端漂移 |
| 评论心情标签 4 种 | ✅ 兼容前端 4 种 + 额外 2 种（🎨 像素美学 / 🐛 捉虫反馈） | 详情页表单实际提供 4 种，文档示例出现另 2 种 |
| 前端切换 Astro SSR / Hybrid 以渲染后台新文章 | ⚠️ 仍为静态构建 + 客户端动态卡片 | 1 核 3.5GB 机器上再跑一个 Astro SSR 进程内存风险高；后台新发布内容通过 `/posts` 接口在仓库大厅**动态追加卡片**，并用内置阅读器弹窗打开正文；如需新文章的独立可爬取 URL，再切换 SSR 即可（本后端已提供 `GET /posts/:slug` 含正文，前端页面可直接取用） |

---

## 十一、初始账号与安全提醒

`npm run seed` 只会创建**一个**账号 —— 作者专属管理员账号，**不再创建任何演示账号 / 体验账号**：

| 账号 | 昵称 | 邮箱 | 角色 | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| `Utmotc` | `Utmotc` | `admin@example.com` | admin | 作者专属账号（已解锁全部功能与全部主题道具） |

- 玩家进入 `/login/` 后**只能注册**自己的账号使用，登录页已移除「快捷体验账号」一键填入按钮，后台登录页也不再有默认账号/密码提示与一键填充。
- 登录与后台管理接口均按 `lower(username)` 做大小写不敏感匹配，因此输入 `Utmotc` 或 `utmotc` 都可以登录，但展示的用户名/昵称保持作者设定的大小写。
- 注册的用户名统一规范为小写（保证唯一性与 URL 安全），邮箱改为**选填**（留空则自动生成占位邮箱）。
- 前端本地模式（无后端时）不再预置任何演示账号；历史版本遗留在浏览器里的 `reader01` / 旧作者号明文口令会在启动时自动清理。

### 登录与后台权限行为

- **已登录访问 `/login/`**：前端在 `bootstrapRemote()` 校验 Token 后自动 `location.replace()` 回目标页面（默认首页），登录页只对访客展示。
- **云端会话判定**：远程模式下 Token 是唯一登录凭据；浏览器里残留的旧缓存账号在没有 Token 时会被 `clearSessionState()` 清空，避免"看起来已登录"。
- **已登录点击顶栏头像**：展开个人资料小面板（等级 / 金币 / 连续签到 / 打卡数 + **👤 个人资料** / **🚪 退出登录**），不再跳转登录页。
- **个人资料页 `/profile/`**：展示昵称、头衔、注册邮箱、账号角色、注册时间与等级/金币/签到/打卡/解锁统计，并提供修改密码表单（原密码 + 两次新密码）；未登录访问会跳转 `/login/?redirect=/profile/`。
- **世界页账号按钮**：登录后左侧「🔑 登录 / 注册」切换为「🚪 退出登录」，页脚的「用户登录」同步切换为「个人资料」。
- **后台入口**：全站仅保留页脚「后台登录」链接，且**直接指向 `/admin/login/`**；快捷菜单与普通登录页均不再提供后台入口。后台控制台在角色校验通过前显示全屏遮罩，不会先露出未登录的后台内容。
- **后台登录**：`/admin/login/` 使用 `rpg.loginAdmin()`，先校验角色再持久化 Token——普通账号登录会被拒绝且**不会踢掉当前前台会话**；已是管理员会话时进入 `/admin/login/` 会自动回到后台。普通用户也可以在该页面手动输入管理员账号进入后台。
- **角色管理**：注册账号默认 `role = user`；只有管理员能在后台「用户账号管理」里把普通账号提升为管理员（`PATCH /admin/users/:username { action: 'setRole', role: 'admin' }`），也可降级，但不能修改自己的角色、不能降级最后一名管理员。
- **退出后台**：会同时退出账号并停留在管理员登录页，避免"已登录管理员 → 自动跳回后台"的循环。
- **修改密码**：`POST /api/v1/account/change-password` 校验原密码后重新 scrypt 哈希并返回新 Token；连续错误 10 分钟内最多尝试 5 次。

> ⚠️ **安全提醒**：`SEED_ADMIN_PASSWORD` 只在首次种子时生效；修改密码需要更新数据库中的 `password_hash`（用 `hashPassword()` 生成）或通过后台接口重置。请确保 `JWT_SECRET` 为随机长串、服务器 `.env` 权限为 `600`。