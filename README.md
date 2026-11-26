# 🕹️ UTMOTC 开源工坊 · 16-Bit 像素 RPG 个人开源博客与仓库中心

> **把想法做成能跑起来的小工具，把仓库写成可以慢慢读的章节。**
>
> 一个融合 **16-Bit 复古像素 RPG 游戏世界**、**GitHub 开源项目展示**、**普通技术博客文章阅读**、**每日签到与项目永久打卡系统**、**金币功能权限树与 UI 主题商铺** 以及 **全功能后台管理控制台 (Pixel CMS)** 的完整前端项目。

---

## 🖼️ 界面预览

| 世界页（2D 像素大地图 + HUD） | 金币商铺与主题道具 |
| :---: | :---: |
| ![世界页](./shots/live-home.png) | ![金币商铺](./shots/ui-shop-board.png) |

| 每日签到 / 项目打卡面板 | 个人资料页 |
| :---: | :---: |
| ![签到面板](./shots/ui-checkin-board.png) | ![个人资料](./shots/ui-profile-page.png) |

| 仓库大厅（项目与文章列表） | 后台管理控制台 |
| :---: | :---: |
| ![仓库大厅](./shots/live-posts.png) | ![后台控制台](./shots/ui-admin-users.png) |

> 更多截图见 [`shots/`](./shots/) 目录。

---

## 📚 核心文档导航

为了方便后续进行后端服务开发、数据库建模与生产部署，项目提供了完整的架构与接口文档（位于 [`docs/`](./docs/) 目录）：

1. 📘 **[项目现状、后端架构、数据库与 Redis 设计文档 (`docs/PROJECT_ARCHITECTURE_AND_DB_DESIGN.md`)](./docs/PROJECT_ARCHITECTURE_AND_DB_DESIGN.md)**
   - 包含：前端已实现功能全景、未实现后端设计规划、是否需要数据库及选型对比（PostgreSQL vs MySQL）、**完整的 10 张核心表 SQL DDL 设计**、**是否需要 Redis 及 6 大核心缓存/分布式锁设计**、安全防刷与 1Panel 部署架构建议。
2. 📗 **[后端 RESTful API 接口规范文档 (`docs/BACKEND_API_SPECIFICATION.md`)](./docs/BACKEND_API_SPECIFICATION.md)**
   - 包含：与前端 [`src/scripts/api-client.ts`](./src/scripts/api-client.ts) 一一对应的标准 RESTful 接口定义、JWT 鉴权规范、请求参数、响应 JSON 结构与错误码字典，后端开发者可直接对照本文档实现接口并无缝接入前端。
3. 🛠️ **[后端实现说明与生产部署手册 (`docs/BACKEND_IMPLEMENTATION_NOTES.md`)](./docs/BACKEND_IMPLEMENTATION_NOTES.md)**
   - 包含：**本项目为什么需要前后端分离**、实际落地的技术选型（Node.js 22 + PostgreSQL 16）、10 张表与接口清单、金币权威化与防刷机制、前端远程模式接入方式、1Panel 生产部署步骤、自动化测试说明，以及与设计文档之间的取舍差异。

### 🚀 后端已实现并部署

本项目已按上述文档完成前后端分离落地：

- **后端服务**：`server/`（Node.js 22 + PostgreSQL 16，`/srv/yanbian/api`，systemd 服务 `yanbian-api`，仅监听 `127.0.0.1:3100`）
- **接口前缀**：`/api/v1/*`，由 1Panel OpenResty 同源反向代理，无需跨域
- **账号 / 金币 / 签到 / 打卡 / 点赞 / 评论 / 商铺 / 站点配置 / 后台 CMS** 全部改为后端数据库权威读写，浏览器控制台无法再篡改金币与权限
- **本地与线上运行方式**：见 [`docs/BACKEND_IMPLEMENTATION_NOTES.md`](./docs/BACKEND_IMPLEMENTATION_NOTES.md) 第八节

---

## ✨ 项目核心特性一览

### 1. 🧭 顶部游戏化 HUD 状态栏与滑落式公告板
- **左侧账号信息区**：像素头像（支持金币解锁佩戴「👑 黄金像素皇冠头像框」）、昵称居中于专属头衔上方、独立 `⭐ 等级` 徽章、独立 `🪙 金币 ▾` 按钮（点击滑出**最近获取/消耗金币流水记录小面板**）。
- **居中主导航**：`世界`（首页 2D 探索与精选）、`仓库`（开源项目与普通博客文章大厅）、`作者`（作者档案、技术栈星盘与成就墙）。
- **右侧统一工具栏**：4 个 `36px` 等高按钮（`📅 每日签到 ▾`、`🪙 商铺 ▾`、`☀️ 浅色 / 🌙 深色`、`☰ 菜单`）。
- **滑落式双列独立滚动面板**：
  - 点击 **`📅 每日签到 ▾`**：从导航栏下方滑落游戏公告板，左列为当月签到日历（支持漏签补签），右列为开源项目与博客文章永久打卡清单。
  - 点击 **`🪙 商铺 ▾`**：从导航栏下方滑落商铺公告板，左右两列拥有独立滚动条。左列解锁 **4 项网站交互功能权限**（点赞、评论、漏签补签、炫彩头衔佩戴台），右列解锁并实时开关 **4 大类 10 款 UI 主题美化道具**（限定主题配色卡带、全屏像素天气粒子、动态像素鼠标皮肤、黄金皇冠头像框）。

### 2. 🗺️ 世界页右侧精致 2D 像素小游戏 (`src/scripts/overworld.ts`)
- **`3×` 超采样高清像素渲染**：画布分辨率 `1440×810`（逻辑坐标 `480×270`），彻底消除图标与中文字体模糊。
- **Delta-Time (`dt`) 帧率无关平滑移动**：角色基础行走速度 `58 px/sec`（按住 `Shift` 或开启冲刺为 `92 px/sec`），在 60Hz / 144Hz / 240Hz 显示器上移动速度完全一致。
- **手绘 8×8 像素矩阵图标 (`MINI_ICONS`)**：地图所有建筑、宝箱、NPC 与史莱姆头顶均采用逐像素绘制的 8×8 图标矩阵与清晰像素描边文字。
- **丰富互动体验**：支持点击任意位置自动寻路、`WASD`/方向键移动、与 NPC 对话、开启 3 个地图宝箱收集金币与秘银钥匙、找野生史莱姆进行每日互动签到。

### 3. 📦 仓库与普通博客文章双模式支持 (`/posts/` & `/posts/[...slug]/`)
- **开源项目 + 普通博客文章双内容模型**：
  - 每个条目均带有清晰的 **`📦 开源项目`**（蓝色标签）或 **`📝 博客文章`**（紫色标签）标识。
  - 仓库大厅支持按 **「全部 / 📦 开源项目 / 📝 博客文章 / 桌面与硬件 / 校园自动化」** 实时筛选。
- **浮动阅读进度条**：文章/项目详情页顶部阅读进度条在向下滚动时自动吸顶浮动在导航栏下方，随时查看阅读百分比。
- **回合制 Boss 互动打卡与结算面板**：点击项目打卡可选择直接打卡或进入 JRPG 回合制对战，击败 Boss 后立即切换为 **「✓ CHECK-IN SUCCESS · 打卡已完成」** 奖励结算面板。
- **原地金币解锁与像素心情评论板**：详情页底部集成项目点赞与像素心情评论板（支持选择 `🔥 硬核实用`、`🎨 像素美学`、`💡 学到了`、`🐛 捉虫反馈` 心情标签），未解锁时支持原地一键消耗金币解锁。

### 4. 🔐 纯账号云端存档架构与精简登录守卫
- **无匿名本地存档**：所有签到、打卡、等级、金币、已解锁权限与 UI 装扮 100% 绑定在登录账号中。
- **未登录访客保护**：未登录时可自由浏览世界/仓库/作者三个页面，但点击任何操作按钮（签到、打卡、点赞、评论、商铺解锁、开宝箱）均弹出精简版 **`🔒 请先登录账号`** 提示框。
- **已登录头像面板**：登录后点击顶栏头像/昵称不再跳转登录页，而是滑出 **个人资料小面板**（等级、金币、连续签到、打卡数 + **👤 个人资料** / **🚪 退出登录**）。
- **个人资料页 (`/profile/`)**：展示通行证昵称/头衔/注册邮箱/角色/注册时间与等级金币、签到打卡统计，并提供 **修改登录密码**（输入原密码 + 两次新密码，服务端校验原密码）。
- **世界页账号按钮**：登录后左侧卡片里的「🔑 登录 / 注册」自动切换为「🚪 退出登录」；页脚「用户登录」同步切换为「个人资料」。
- **登录页仅对访客展示**：已登录且 Token 仍在有效期内访问 `/login/` 会自动返回目标页面；登录页已移除所有「快捷体验账号」一键填入入口。
- **后台入口唯一**：仅保留页面底部栏的「后台登录」入口（直达 `/admin/login/`），后台控制台在角色校验通过前显示遮罩，不会先露出后台内容；`/admin/` 只接受**管理员账号**（普通账号会被拦回管理员登录页，且不会顶掉当前前台会话；也可在后台登录页手动输入管理员账号进入）。

### 5. 🛡️ 全功能后台管理控制台 (`/admin/`)
- **仪表盘总览**：核心 KPI 统计卡片、近 7 日每日签到趋势像素柱状图、各项目打卡热度排行。
- **开源项目与博客文章 CRUD**：支持发布新 `📦 开源项目` 或 `📝 普通博客文章`，支持对全站任意项目或文章进行 **✏️ 编辑** 与 **🗑️ 删除**，修改后前台实时同步。
- **签到与打卡审计**：查看所有账号今日签到状态与已打卡项目，支持管理员手动补签或重置项目打卡记录。
- **用户与评论管理**：账号列表、发放金币、一键满权限、账号封禁/解封、**⬆️ 提升为管理员 / ⬇️ 降为普通用户**、全站像素评论审核与删除（注册账号默认一律为普通用户，角色只能由管理员在后台调整）。
- **站点动态参数设置**：实时修改站点名称、作者昵称、头衔、城市、GitHub 链接、首页标语、作者简介与作者手记，前台所有页面通过响应式数据绑定（`data-site-*`）实时生效，并支持全站数据一键导出 JSON。

### 6. 📱 完善的移动端与 PC 端响应式适配
- 严格通过 `@media (max-width: 768px)` 对移动端（`375px–430px` 手机屏幕）进行专门优化：顶部 HUD 四宫格工具栏、金币流水固定视口居中弹窗、滑落面板单层顺滑滚动、表格横向触控滚动，**零横向溢出，且 100% 不影响 PC 端原有样式**。

### 7. 🕹️ 世界页 2D 小游戏默认冲刺
- 进入世界页后角色**默认处于冲刺移动状态**（右侧「⚡ 冲刺: 开」高亮）；点击按钮或按 `Shift` 可临时提速，松开 `Shift` 回到按钮的锁定状态。
- 快捷菜单（☰）精简为系统开关（浅色/音效/音乐/CRT）与退出登录/关闭，不再放置页面跳转与重置存档按钮。

---

## 🗂️ 项目目录结构

```text
yanbian/
├── docs/
│   ├── PROJECT_ARCHITECTURE_AND_DB_DESIGN.md  # 项目现状、数据库 DDL 设计、Redis 架构与部署建议
│   └── BACKEND_API_SPECIFICATION.md           # 后端 RESTful API 接口文档 (对接 api-client.ts)
├── public/
│   └── assets/                                # 像素 SVG 头像、NPC 立绘、精灵图标与地图素材
├── src/
│   ├── components/
│   │   ├── Hud.astro                          # 顶部 HUD 导航栏 + 金币获取记录小面板
│   │   ├── CheckInModal.astro                 # 顶部滑落式：每日签到日历 & 项目永久打卡公告板
│   │   ├── ShopModal.astro                    # 顶部滑落式：双列独立滚动金币商铺 (功能权限 + UI 主题道具)
│   │   ├── BattleModal.astro                  # 回合制 Boss 互动打卡对战弹窗 + 胜利结算面板
│   │   ├── AuthGuardModal.astro               # 访客操作拦截精简提示框 (🔒 请先登录账号)
│   │   ├── PauseModal.astro                   # 快捷菜单与音效/CRT/存档控制面板
│   │   └── PixelFooter.astro                  # 底部动态站点信息栏
│   ├── content/
│   │   └── posts/                             # Markdown 内容集合 (支持 contentType: 'project' | 'article')
│   ├── data/
│   │   └── site.ts                            # 站点初始默认种子配置 (支持后台动态覆盖)
│   ├── layouts/
│   │   └── BaseLayout.astro                   # 全局像素布局、天气粒子图层、光驱启动动画与弹窗挂载
│   ├── lib/
│   │   ├── posts.ts                           # 内容集合查询与阅读时长计算
│   │   └── labels.ts                          # 稀有度与道具分类中文映射
│   ├── pages/
│   │   ├── index.astro                        # 世界页：作者名片 + 2D 像素小游戏 + 精选仓库与文章
│   │   ├── about.astro                        # 作者页：作者档案、近期动态、技术栈星盘、开源成就墙
│   │   ├── login.astro                        # 通行证登录 / 注册页 (注册即赠 80 金币)
│   │   ├── posts/
│   │   │   ├── index.astro                    # 仓库页：开源项目 & 普通博客文章筛选大厅
│   │   │   └── [...slug].astro                # 详情阅读页：吸顶阅读进度条 + 打卡 + 点赞 + 像素评论板
│   │   └── admin/
│   │       ├── index.astro                    # 后台管理控制台 (6 大管理模块 + 动态站点设置)
│   │       └── login.astro                    # 后台管理员登录页
│   ├── scripts/
│   │   ├── api-client.ts                      # 前后端分离 RESTful API 客户端适配层 (支持环境变量切换后端)
│   │   ├── rpg-engine.ts                      # 核心响应式状态引擎 (账号、签到、金币流水、商铺、动态站点数据)
│   │   ├── overworld.ts                       # 2D 像素世界 Canvas 游戏引擎 (3x 超采样 + dt 移动控制)
│   │   └── pixel.ts                           # 页面交互控制器与 DOM 动态绑定
│   └── styles/
│       └── pixel.css                          # 16-Bit 像素 UI 样式表 + 限定主题配色 + 移动端响应式适配
├── astro.config.mjs
├── package.json
└── tsconfig.json
```

---

## 🚀 本地开发与构建指南

### 1. 安装依赖
```bash
pnpm install
# 或者使用 npm
npm install
```

### 2. 启动本地开发服务器
```bash
pnpm dev
# 访问 http://localhost:4321
```

### 3. 构建生产环境静态包
```bash
pnpm build
# 或直接使用 node 执行构建：
node ./node_modules/astro/astro.js build
```

### 4. 预览生产构建产物
```bash
pnpm preview
# 或：
node ./node_modules/astro/astro.js preview --port 4321 --host 127.0.0.1
```

### 5. 前后端分离模式（生产环境默认启用）

前端已内置完整的 API 客户端 [`src/scripts/api-client.ts`](./src/scripts/api-client.ts)，并通过 `.env` 切换到远程后端：

```env
# 同源部署（推荐，1Panel OpenResty 将 /api/ 反代到 Node 服务）
PUBLIC_ENABLE_REMOTE_API=true
PUBLIC_API_BASE_URL=

# 或跨域部署
# PUBLIC_API_BASE_URL=https://api.yourdomain.com
```

也可在运行时注入 `window.__UTMOTC_API_BASE__ = ''`（同源）或 `'https://api.example.com'`（跨域）切换后端地址。

启用后：页面启动会拉取 `/api/v1/site/config`、`/api/v1/posts`、点赞数与评论，并在有 Token 时调用 `/api/v1/auth/me`；所有账号动作（签到、项目打卡、点赞、评论、商铺解锁、开宝箱、撸猫）都由后端事务结算并返回权威 `SaveState`。

### 6. 后端与测试

```bash
# 后端（独立目录）
cd server
cp .env.example .env      # 配置 DATABASE_URL / JWT_SECRET / SEED_ADMIN_PASSWORD
npm install && npm run migrate && npm run seed
npm start                 # http://127.0.0.1:3100

# 后端集成测试（需要测试库）
TEST_DATABASE_URL=postgres://user:pass@127.0.0.1:5432/yanbian_test ALLOW_DB_RESET=true npm test

# 前端端到端验收（真实 Chrome Headless）
node tools/dev-static-server.mjs dist 8080
node tools/e2e-check.mjs
```

详细部署与运维见 [`docs/BACKEND_IMPLEMENTATION_NOTES.md`](./docs/BACKEND_IMPLEMENTATION_NOTES.md)。

> 🔐 **安全约定**：仓库内不保存任何真实凭据。`server/.env.example` 只提供 `CHANGE_ME_*` 占位符，真实密码（`SEED_ADMIN_PASSWORD`）、`JWT_SECRET`、数据库连接串请写在你本机/服务器的 `.env` 中；`.env*` 已被 `.gitignore` 排除。端到端测试脚本（`tools/e2e-check.mjs`、`tools/shot-ui.mjs`）的管理员账号也只从 `E2E_ADMIN_USER` / `E2E_ADMIN_PASS` 环境变量读取。

---

## 📄 开源协议

本项目基于 [MIT License](./LICENSE) 开源，欢迎 Fork、学习与二次创作。博客文章内容版权归作者所有，转载请注明出处。
