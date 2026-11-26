# 📗 UTMOTC 开源工坊 · 后端 RESTful API 接口规范文档

> **文档版本**：v2.0  
> **基础路径 (Base URL)**：`/api/v1`  
> **前端对接文件**：[`src/scripts/api-client.ts`](../src/scripts/api-client.ts)  
> **配套数据库设计**：[《项目现状、后端架构、数据库与 Redis 设计详解 (`PROJECT_ARCHITECTURE_AND_DB_DESIGN.md`)》](./PROJECT_ARCHITECTURE_AND_DB_DESIGN.md)

---

## 一、 通用规范与约定

### 1. 请求头与 JWT 鉴权
除公开只读接口（获取项目/文章列表、获取站点公开配置、登录、注册）外，所有涉及账号操作的接口均需在 HTTP Header 中携带 Bearer Token：

```http
Authorization: Bearer <jwt_access_token>
Content-Type: application/json
```

### 2. 统一响应 JSON 结构 (`ApiResponse<T>`)
所有接口均返回统一的 JSON 信封格式（与 `src/scripts/api-client.ts` 中的 `ApiResponse<T>` 完全一致）：

```json
{
  "code": 0,
  "message": "OK",
  "data": { ... },
  "timestamp": 1764000000000
}
```

### 3. 全局业务状态码字典 (`code`)

| 状态码 (`code`) | HTTP 状态码 | 含义说明 | 前端处理行为 |
| :--- | :--- | :--- | :--- |
| `0` | `200 OK` | 请求成功 | 正常渲染并更新 `rpg.state` |
| `40001` | `400 Bad Request` | 参数校验失败（如用户名格式错误、评论为空） | 弹出 `warn` 像素 Toast 提示 |
| `40101` | `401 Unauthorized` | 未登录或 JWT Token 已过期 | 弹出 `#auth-guard-modal` (`🔒 请先登录账号`) |
| `40301` | `403 Forbidden` | 账号未解锁对应网站功能权限（如未解锁点赞/评论/补签） | 提示消耗金币原地解锁或打开商铺公告板 |
| `40302` | `403 Forbidden` | 账号已被封禁或无管理员权限 | 拒绝操作并提示联系管理员 |
| `40901` | `409 Conflict` | 今日已签到 / 该项目已永久打卡 / 已点过赞（幂等冲突） | 刷新本地已打卡/已签到状态 |
| `42201` | `422 Unprocessable` | 账户金币余额不足 | 提示当前持有金币与所需金币差额 |
| `42901` | `429 Too Many Requests` | 触发 Redis 接口防刷限流 | 提示“操作太频繁，请稍后再试” |

---

## 二、 账号认证与金币流水接口 (`Auth & Account`)

### 1. 用户注册 (`POST /api/v1/auth/register`)
- **权限**：公开
- **业务逻辑**：创建新用户，默认赠送 **80 金币**，并在 `gold_transactions` 表写入一条 `+80 注册通行证初始赠送` 流水记录。
- **请求体 (`Request Body`)**：
```json
{
  "username": "pixel_dev",
  "displayName": "像素冒险家",
  "email": "pixel_dev@example.com",
  "password": "YourPassword123"
}
```
- **成功响应 (`200 OK`)**：
```json
{
  "code": 0,
  "message": "注册成功，已赠送 80 初始金币",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "username": "pixel_dev",
      "displayName": "像素冒险家",
      "email": "pixel_dev@example.com",
      "role": "user",
      "status": "active",
      "createdAt": "2026-11-25",
      "save": {
        "level": 1,
        "exp": 0,
        "gold": 80,
        "checkinDates": [],
        "checkedProjects": [],
        "unlockedFeatures": [],
        "unlockedCosmetics": [],
        "customTitle": "",
        "activeSpecialTheme": "",
        "activeWeatherFx": "",
        "activeCursorSkin": "",
        "activeAvatarFrame": false,
        "goldLogs": [
          {
            "id": "glog-1764000000",
            "amount": 80,
            "reason": "注册通行证初始赠送",
            "time": "11-25 10:00"
          }
        ]
      }
    }
  },
  "timestamp": 1764000000000
}
```

### 2. 用户登录 (`POST /api/v1/auth/login`)
- **权限**：公开
- **请求体**：
```json
{
  "username": "utmotc",
  "password": "admin123"
}
```
- **成功响应**：同注册接口，返回 `{ token, user }`。

### 3. 获取当前登录账号完整状态 (`GET /api/v1/auth/me`)
- **权限**：需登录 (`Bearer Token`)
- **用途**：页面初始化时拉取当前账号最新的等级、金币、签到日期数组、已打卡项目、已解锁功能与 UI 装扮状态。

### 4. 获取最近金币收支记录 (`GET /api/v1/account/gold-logs`)
- **权限**：需登录 (`Bearer Token`)
- **用途**：点击顶部导航栏 **`🪙 金币 ▾`** 按钮时，渲染滑出的最近金币流水小面板 (`#gold-log-popover`)。
- **查询参数**：`?limit=15`（默认 15 条）
- **成功响应**：
```json
{
  "code": 0,
  "message": "OK",
  "data": {
    "currentGold": 235,
    "logs": [
      {
        "id": "glog-105",
        "amount": -50,
        "balanceAfter": 235,
        "reason": "解锁功能：💬 开源仓库像素评论板",
        "time": "11-25 14:20"
      },
      {
        "id": "glog-104",
        "amount": 35,
        "balanceAfter": 285,
        "reason": "每日签到 (连续3天)",
        "time": "11-25 09:12"
      }
    ]
  },
  "timestamp": 1764000000000
}
```

---

## 三、 每日签到与漏签补签接口 (`Daily Check-in`)

### 1. 执行今日每日签到 (`POST /api/v1/checkins/daily`)
- **权限**：需登录 (`Bearer Token`)
- **核心规则**：
  - 每个账号每个自然日 (`YYYY-MM-DD`) **仅限签到 1 次**。
  - 基础奖励：`+45 EXP`，`+25 金币`；连续签到奖励：`min(30, (streak - 1) * 5)` 额外金币。
  - 若连续签到达到 3 天，自动解锁成就 `streak-3`。
- **请求体**：
```json
{
  "source": "签到面板打卡"
}
```
- **成功响应 (`200 OK`)**：
```json
{
  "code": 0,
  "message": "今日签到成功",
  "data": {
    "today": "2026-11-25",
    "expEarned": 45,
    "goldEarned": 35,
    "streak": 3,
    "totalCheckins": 12,
    "level": 3,
    "exp": 40,
    "gold": 285,
    "checkinDates": ["2026-11-23", "2026-11-24", "2026-11-25"]
  },
  "timestamp": 1764000000000
}
```

### 2. 签到日历漏签补签 (`POST /api/v1/checkins/makeup`)
- **权限**：需登录，且已解锁 `makeup-checkin`（**📅 签到日历漏签补签特权**，40 金币解锁）。
- **核心规则**：
  - `date` 必须早于今日 (`date < today`) 且尚未签到。
  - 每次补签扣除 **15 金币**，获得 `+20 EXP`，补签日期计入连续签到天数计算。
- **请求体**：
```json
{
  "date": "2026-11-22"
}
```
- **成功响应**：返回更新后的 `{ date, goldCost: 15, expEarned: 20, streak, gold, checkinDates }`。

---

## 四、 开源项目与普通博客文章接口 (`Repositories & Blog Articles`)

### 1. 获取全部项目与博客文章列表 (`GET /api/v1/posts`)
- **权限**：公开（若携带 Token 则额外返回当前用户对该条目的 `hasCheckedIn` 和 `hasLiked` 状态）
- **查询参数**：
  - `contentType`（可选）：`project`（仅开源项目）| `article`（仅普通博客文章）| 不传返回全部
  - `category`（可选）：按分类过滤
- **成功响应 (`200 OK`)**：
```json
{
  "code": 0,
  "message": "OK",
  "data": [
    {
      "slug": "anr-studio",
      "contentType": "project",
      "questId": "Q-01",
      "title": "ANR-Studio：用 Tauri 2 + React 19 打造 AI 漫剧桌面工作台",
      "category": "Tauri / React / AI",
      "rank": "S",
      "areaCn": "开源桌面工坊",
      "expReward": 180,
      "goldReward": 80,
      "dropItem": "rune-reducer",
      "dropItemName": "ANR 分镜脚本核心",
      "bossId": "anr-studio",
      "secret": false,
      "description": "基于 Tauri 2、React 19 与 TypeScript 构建的 AI 漫剧与视频制作桌面端工具。",
      "date": "2026-03-28",
      "likesCount": 42,
      "checkinsCount": 19,
      "commentsCount": 6
    },
    {
      "slug": "tauri-desktop-notes",
      "contentType": "article",
      "questId": "A-01",
      "title": "为什么我偏爱用 Tauri 2 写轻量桌面小工具",
      "category": "技术随笔 / 博客",
      "rank": "A",
      "areaCn": "开源谷书斋",
      "expReward": 120,
      "goldReward": 50,
      "dropItem": "rune-reducer",
      "dropItemName": "阅读笔记书签",
      "bossId": "feature-creep",
      "secret": false,
      "description": "聊聊从 Electron 迁移到 Rust + Tauri 2 后的安装包体积与内存占用体验。",
      "date": "2026-11-20",
      "likesCount": 18,
      "checkinsCount": 11,
      "commentsCount": 3
    }
  ],
  "timestamp": 1764000000000
}
```

### 2. 完成项目/文章永久打卡 (`POST /api/v1/posts/:slug/checkin`)
- **权限**：需登录 (`Bearer Token`)
- **核心规则**：
  - **每个账号每个项目/文章永久限打卡 1 次**（数据库 `UNIQUE(user_id, post_id)` 约束）。
  - 打卡成功后发放该项目配置的 `expReward`、`goldReward` 以及纪念信物 `dropItem`。
- **请求体**：
```json
{
  "mode": "boss_battle"
}
```
- **成功响应 (`200 OK`)**：
```json
{
  "code": 0,
  "message": "项目永久打卡完成",
  "data": {
    "slug": "anr-studio",
    "expEarned": 180,
    "goldEarned": 80,
    "dropItemName": "ANR 分镜脚本核心",
    "checkedProjects": ["anr-studio"],
    "level": 4,
    "exp": 20,
    "gold": 365
  },
  "timestamp": 1764000000000
}
```

### 3. 为项目/文章点赞或取消点赞 (`POST /api/v1/posts/:slug/like`)
- **权限**：需登录，且已解锁 `like-feature`（**👍 项目点赞与热度助威**，30 金币解锁）。
- **业务逻辑**：若未点赞则新增点赞并返回 `liked: true`（首次点赞奖励 `+5 EXP`）；若已点赞则取消点赞并返回 `liked: false`。
- **成功响应**：
```json
{
  "code": 0,
  "message": "OK",
  "data": {
    "slug": "anr-studio",
    "liked": true,
    "count": 43
  },
  "timestamp": 1764000000000
}
```

### 4. 获取项目/文章下的像素评论列表 (`GET /api/v1/posts/:slug/comments`)
- **权限**：公开
- **成功响应**：
```json
{
  "code": 0,
  "message": "OK",
  "data": [
    {
      "id": "cmt-101",
      "projectSlug": "anr-studio",
      "username": "pixel_dev",
      "displayName": "像素冒险家",
      "userTitle": "💎 开源赞助人",
      "moodTag": "🔥 硬核实用",
      "content": "Tauri 2 + React 19 的分镜流水线思路太清晰了，打包体积真的很小！",
      "createdAt": "2026-11-25 14:30"
    }
  ],
  "timestamp": 1764000000000
}
```

### 5. 发表像素心情评论 (`POST /api/v1/posts/:slug/comments`)
- **权限**：需登录，且已解锁 `comment-feature`（**💬 开源仓库像素评论板**，50 金币解锁）。
- **请求体**：
```json
{
  "content": "像素风和开源文档结合得很有意思！",
  "moodTag": "🎨 像素美学"
}
```
- **成功响应**：返回新创建的 `ProjectComment` 对象，同时奖励发表者 `+10 EXP`。

### 6. 删除像素评论 (`DELETE /api/v1/comments/:id`)
- **权限**：需登录（仅评论作者本人或 `role === 'admin'` 的管理员可删除）。

---

## 五、 金币商铺：功能权限与 UI 主题美化道具接口 (`Gold Shop`)

### 1. 解锁网站交互功能权限 (`POST /api/v1/shop/unlock-feature`)
- **权限**：需登录 (`Bearer Token`)
- **支持解锁的 `featureId` 清单**：
  - `like-feature`（30 金币）：👍 项目点赞与热度助威
  - `comment-feature`（50 金币）：💬 开源仓库像素评论板
  - `makeup-checkin`（40 金币）：📅 签到日历漏签补签特权
  - `title-badge`（60 金币）：🎨 账号专属炫彩头衔佩戴台（解锁后若无头衔，默认自动佩戴 `💎 开源赞助人`）
- **请求体**：
```json
{
  "featureId": "comment-feature"
}
```
- **成功响应**：
```json
{
  "code": 0,
  "message": "已永久解锁【💬 开源仓库像素评论板】",
  "data": {
    "unlockedFeatures": ["like-feature", "comment-feature"],
    "gold": 185,
    "customTitle": ""
  },
  "timestamp": 1764000000000
}
```

### 2. 切换当前佩戴的专属头衔 (`PUT /api/v1/shop/select-title`)
- **权限**：需登录，且已解锁 `title-badge`
- **请求体**：
```json
{
  "titleId": "🧙‍♂️ 代码炼金术师"
}
```

### 3. 解锁或切换 UI 主题美化道具 (`POST /api/v1/shop/cosmetics/toggle`)
- **权限**：需登录 (`Bearer Token`)
- **支持解锁与开关的 `propId` 清单**：
  - **配色主题 (`theme`)**：`theme-gameboy` (60G)、`theme-cyber` (80G)、`theme-amber` (60G)
  - **全屏天气 (`weather`)**：`fx-snow` (50G)、`fx-sakura` (50G)、`fx-fireflies` (50G)
  - **像素光标 (`cursor`)**：`cursor-sword` (40G)、`cursor-paw` (40G)、`cursor-wand` (45G)
  - **头像框 (`frame`)**：`frame-crown` (70G)
- **业务逻辑**：
  - 若尚未解锁该 `propId`：校验并扣除金币，写入 `user_unlocks` 表，并自动将该道具设为启用状态。
  - 若已解锁该 `propId`：不扣金币，直接切换该道具的启用/关闭状态（同类别道具互斥）。
- **请求体**：
```json
{
  "propId": "theme-gameboy"
}
```
- **成功响应**：
```json
{
  "code": 0,
  "message": "已启用【🟢 复古掌机绿主题卡带 (GameBoy)】",
  "data": {
    "unlockedCosmetics": ["theme-gameboy", "fx-snow"],
    "activeSpecialTheme": "theme-gameboy",
    "activeWeatherFx": "fx-snow",
    "activeCursorSkin": "",
    "activeAvatarFrame": false,
    "gold": 125
  },
  "timestamp": 1764000000000
}
```

---

## 六、 站点全局配置与后台管理接口 (`Site Config & Admin CMS`)

### 1. 获取站点全局公开配置 (`GET /api/v1/site/config`)
- **权限**：公开
- **成功响应**：
```json
{
  "code": 0,
  "message": "OK",
  "data": {
    "name": "UTMOTC 开源工坊",
    "author": "UTMOTC",
    "role": "全栈工具制造者 · 开源工匠",
    "location": "GitHub · 开源大陆",
    "github": "https://github.com/UTMOTC",
    "tagline": "把想法做成能跑起来的小工具，把仓库写成可以慢慢读的章节",
    "description": "我是 UTMOTC，这里记录我在 GitHub 上开源的桌面应用、校园自动化工具与技术随笔。",
    "authorBio": "我是 UTMOTC，一个喜欢把想法做成工具的人...",
    "now": [
      { "key": "主力维护", "value": "ANR-Studio (AI 漫剧工作台)" },
      { "key": "近期构建", "value": "dsh-balance-card (平衡卡工具)" },
      { "key": "自动化脚本", "value": "LoginCCITNet (校园网自动登录)" },
      { "key": "当前状态", "value": "持续造轮子 · 欢迎 Star 与交流" }
    ]
  },
  "timestamp": 1764000000000
}
```

### 2. 更新站点全局配置 (`PUT /api/v1/admin/site/config`)
- **权限**：管理员 (`role === 'admin'`)
- **请求体**：传入 `Partial<SiteConfigData>`，保存后清除 Redis `utmotc:cache:site_config` 缓存。

### 3. 后台发布或编辑开源项目 / 博客文章 (`POST /api/v1/admin/posts` & `PUT /api/v1/admin/posts/:slug`)
- **权限**：管理员 (`role === 'admin'`)
- **请求体**：
```json
{
  "slug": "rust-tauri-practice",
  "contentType": "article",
  "questId": "A-02",
  "title": "Rust + Tauri 2 桌面端跨平台打包踩坑笔记",
  "category": "Rust / Tauri",
  "rank": "A",
  "areaCn": "开源谷书斋",
  "expReward": 150,
  "goldReward": 60,
  "dropItemName": "Rust 齿轮徽章",
  "secret": false,
  "description": "总结 Windows 与 macOS 双端签名、WebView2 体积优化与 IPC 通信实践。",
  "body": "## 一、背景\n\n在使用 Tauri 2 构建桌面工具时..."
}
```

### 4. 后台删除项目或博客文章 (`DELETE /api/v1/admin/posts/:slug`)
- **权限**：管理员 (`role === 'admin'`)

### 5. 后台用户管理操作 (`PATCH /api/v1/admin/users/:username`)
- **权限**：管理员 (`role === 'admin'`)
- **支持的操作**：发放金币 (`grantGold`)、一键开启满权限 (`unlockAllFeatures`)、封禁/解封账号 (`status: 'active' | 'banned'`)、补签今日 (`toggleTodayCheckin`)、重置项目打卡 (`resetProjectCheckins`)。
