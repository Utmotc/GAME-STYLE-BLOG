# yanbian-api · UTMOTC 开源工坊后端

Node.js 22 + PostgreSQL 16 实现的 RESTful API，接口契约与前端 `src/scripts/api-client.ts` 一一对应。
完整设计说明见 [`../docs/BACKEND_IMPLEMENTATION_NOTES.md`](../docs/BACKEND_IMPLEMENTATION_NOTES.md)。

## 快速开始

```bash
cp .env.example .env       # 填写 DATABASE_URL 与 JWT_SECRET
npm install                # 仅依赖 pg
npm run migrate            # 建表（幂等）
npm run seed               # 导入 Markdown 种子内容 + 初始账号/评论 + 站点配置
npm start                  # 默认 http://127.0.0.1:3100
```

## 常用命令

| 命令 | 说明 |
| :--- | :--- |
| `npm start` | 启动 HTTP API（生产环境由 systemd 托管） |
| `npm run migrate` | 应用 `sql/schema.sql` |
| `npm run migrate -- --reset` | 清空 public schema 后重建（需 `ALLOW_DB_RESET=true`，仅测试用） |
| `npm run seed` | 幂等导入种子数据（已有数据不会覆盖） |
| `npm test` | `node:test` 集成测试，需要 `TEST_DATABASE_URL` + `ALLOW_DB_RESET=true` |
| `node scripts/build-seed.mjs` | 从 `../src/content/posts/*.md` 重新生成 `seed/posts.json` |

## 环境变量

见 `.env.example`。关键项：`DATABASE_URL`、`JWT_SECRET`（≥32 字符，缺失会拒绝启动）、`PORT`、`APP_TIMEZONE`。
可选限流阈值：`RATE_LOGIN_MAX`、`RATE_REGISTER_MAX`、`RATE_COMMENT_MAX`、`RATE_CHECKIN_MAX`、`RATE_UNLOCK_MAX`。

## 目录

```
sql/schema.sql          10 张核心表（与设计文档一致）
src/server.js           HTTP 入口：路由、统一信封、错误映射、优雅退出
src/routes/*.js         业务路由
src/state.js            SaveState 装配（从 10 张表实时聚合）
src/economy.js          金币流水 / 经验升级 / 连续签到
src/catalog.js          价格、道具、宝箱、经济参数唯一权威
tests/                  catalog 一致性测试 + 全链路集成测试
```

## 运维

生产环境由 `/etc/systemd/system/yanbian-api.service` 托管，监听 `127.0.0.1:3100`，由 1Panel OpenResty 将 `/api/` 反代到该端口。

```bash
systemctl status yanbian-api
journalctl -u yanbian-api -f
```