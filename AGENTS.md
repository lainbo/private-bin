# AGENTS.md

本文件是给后续维护者和 AI 代理的接手说明。无论用户使用什么语言交流，本项目维护沟通都默认使用简体中文。

## 项目概览

这是一个部署在 Cloudflare Workers 上的零知识纯文字粘贴板，目标是复刻 PrivateBin 的核心安全模型，但使用现代前端和 Cloudflare 原生部署方式。

核心原则：

- 服务端只保存密文和公开元数据，不保存明文、不保存 URL fragment 中的解密 key、不保存查看密码。
- 创建 paste 必须 passkey 登录；查看分享链接默认不需要登录。
- 如果创建者设置了查看密码，密码只在浏览器端参与密钥派生，不会发送到服务端。
- 支持过期时间和阅后即焚；不支持永久保存。
- 只做纯文字传输；不做文件、图片、PDF、媒体上传，不做 Markdown/HTML 预览，不做多语言翻译系统。

当前线上地址：

- `https://bin.lainbo.dev`
- Cloudflare Worker name：`private-bin`
- D1 database name：`private-bin`
- D1 database id：见 `cloudflare.config.ts`

## 技术栈

- 包管理器：`pnpm`
- 前端：React 19、TypeScript、Vite 8
- React 插件：`@vitejs/plugin-react-oxc`
- 样式：Tailwind CSS v4（`@tailwindcss/vite`）配合 `src/styles.css`
- 编辑器：Monaco（`@monaco-editor/react`，桌面端懒加载；移动端使用原生 textarea），`monaco-editor` 通过 pnpm 补丁使用修复版 DOMPurify
- Cloudflare：`@cloudflare/vite-plugin`（v2）、`cf` CLI（全局安装，CI 下通过 `scripts/run-cf.mjs` 回退 `npx cf@latest`）、Workers Static Assets、D1
- 测试：Vitest
- 加密：浏览器 Web Crypto + WebAssembly，AES-GCM + Argon2id（64 MiB、4 次、并行度 5）
- Passkey/WebAuthn：`@simplewebauthn/browser`、`@simplewebauthn/server`
- 代码高亮：Shiki，查看代码模式时懒加载
- 二维码：`qrcode`
- 图标：`lucide-react`

注意：`@vitejs/plugin-react-oxc` 目前会提示 deprecated，因为新版 `@vitejs/plugin-react` 已吸收相关能力；但该项目是按用户偏好选用 voidzero/oxc 方向，除非明确要求，不要主动替换。

## 目录导览

- `src/App.tsx`：根组件，负责登录状态、路由切换和页脚。
- `src/routes.ts`：前端路由类型和按地址解析当前路由。
- `src/pages/Home.tsx`：创建页，包含编辑器、选项、成功后的分享链接和二维码。
- `src/pages/ViewPaste.tsx`：查看页，包含阅后即焚确认、查看密码输入和解密。
- `src/pages/AdminPage.tsx`：管理员用户管理页。
- `src/components/`：页面共用组件，包括 passkey 登录/注册、顶栏、代码查看器和提示组件。
- `src/lib/ui.ts`：界面错误文案和头像首字母等展示辅助函数。
- `src/main.tsx`：React 入口。
- `src/styles.css`：全局 UI 样式，桌面优先，同时适配移动端。
- `src/shared/constants.ts`：过期选项、语言选项、大小限制等共享常量。
- `src/shared/api-types.ts`：前后端共享 API 类型。
- `src/lib/paste-crypto.ts`：前端加密/解密、查看密码参与派生、URL fragment 相关核心逻辑。
- `src/lib/argon2.ts`、`src/lib/argon2.worker.ts`：在独立 Web Worker 中执行 Argon2id，避免阻塞主线程。
- `src/lib/passkey.ts`：浏览器端 WebAuthn/passkey 调用。
- `src/lib/syntax.ts`：Shiki 懒加载高亮器，只加载选定语言和主题。
- `src/worker/index.ts`：Worker fetch 入口和 API 路由。
- `src/worker/auth.ts`：passkey 注册、登录、session、admin 用户管理。
- `src/worker/pastes.ts`：paste 创建、读取、删除、过期、阅后即焚逻辑。
- `src/worker/db.ts`：D1 查询辅助和过期数据清理。
- `src/worker/response.ts`：JSON 响应、安全响应头、同源检查。
- `src/worker/rate-limit.ts`：原生 Rate Limiting 检查及 HTTP 429 重试提示。
- `migrations/0001_initial.sql`：D1 schema。
- `cloudflare.config.ts`：本地真实 Cloudflare Worker、Static Assets、D1、域名和公开环境变量配置，已在 `.gitignore` 中排除。
- `cloudflare.config.example.ts`：可提交的 Cloudflare 配置模板；新环境部署时复制为 `cloudflare.config.ts` 后替换域名和 D1 ID。
- `tests/`：Vitest 测试，覆盖前端加密解密、paste 读取与阅后即焚、管理员用户操作、cookie 解析和安全响应头。

## 本地开发

常用命令：

```bash
pnpm install
pnpm dev
pnpm typecheck
pnpm test
pnpm build
pnpm cf-types
```

本地开发服务通常是 Vite 启动的 `http://127.0.0.1:5173/`。

`src/worker/response.ts` 对本地 `localhost` / `127.0.0.1` 的静态资源响应放宽了 CSP 的 `script-src 'unsafe-inline'`，这是为了允许 Vite dev 注入 React Refresh preamble。生产环境不会放宽该项。生产 CSP 保留窄范围的 `'wasm-unsafe-eval'` 供 Argon2id WebAssembly 使用，不要改成更宽松的 `'unsafe-eval'`。

## Cloudflare 部署

自动发布使用 Workers Builds：`main` 推送触发，关闭非生产分支构建。构建命令为 `pnpm install --frozen-lockfile && pnpm build:ci`，部署命令为 `pnpm run deploy`。Cloudflare 构建变量设置 `PNPM_VERSION=12.3.4`、`SKIP_DEPENDENCY_INSTALL=true`、`DEPLOY_HOST` 和 `D1_DATABASE_ID`；Node.js 版本由 `.node-version` 固定。

`scripts/configure-build.mjs` 从 `cloudflare.config.example.ts` 和上述部署标识生成真实 `cloudflare.config.ts`。自动构建随后执行 `cf-types`、类型检查、现有测试和构建。模板是自动发布的 Worker 配置依据，限流、Cron、注册开关等变更必须同步到模板。真实配置继续忽略；本地使用已有配置时运行 `pnpm check && pnpm build`，不要执行会覆盖配置的 `build:ci`。D1 迁移单独执行。

当前部署形态是单个 Worker：

- Worker 处理 `/api/*`
- Static Assets 服务前端 SPA
- `assets.notFoundHandling` 使用 `single-page-application`
- `assets.runWorkerFirst` 为 `true`
- 自定义域名为 `bin.lainbo.dev`
- `workersDev` 为 `false`
- Cron 每 5 分钟清理过期数据；读取时仍立即校验过期时间。
- `AUTH_RATE_LIMITER` 按来源 IP 合并限制登录和注册接口为每分钟 30 次。
- `CREATE_RATE_LIMITER` 按已认证用户限制创建接口为每分钟 10 次。

公开仓库不会提交真实 `cloudflare.config.ts`。首次部署时：

```bash
cp cloudflare.config.example.ts cloudflare.config.ts
```

然后替换 `DB.id`、`PUBLIC_ORIGIN`、`RP_ID` 和 `domains`。

部署命令：

```bash
pnpm deploy
```

部署前建议跑：

```bash
pnpm cf-types
pnpm typecheck
pnpm test
pnpm build
cf deploy --dry-run --prebuilt
```

D1 migration（`cf` 默认对远端执行，本地模拟加 `--local`）：

```bash
cf d1 migrations apply <DATABASE_ID> --dir migrations
cf d1 migrations list <DATABASE_ID> --dir migrations
```

修改 `cloudflare.config.ts` 后，记得运行：

```bash
pnpm cf-types
```

## 环境变量和注册窗口

当前公开配置在 `cloudflare.config.ts` 的 `worker.env`：

- `ALLOW_PASSKEY_REGISTRATION=false`
- `PUBLIC_ORIGIN=https://bin.lainbo.dev`
- `RP_ID=bin.lainbo.dev`
- `SESSION_TTL_DAYS=30`

注册窗口流程：

1. 需要新增可信用户或设备时，把 `ALLOW_PASSKEY_REGISTRATION` 改为 `"true"`。
2. 重新部署。
3. 用户在 `https://bin.lainbo.dev` 注册 passkey。
4. 注册完成后立即把 `ALLOW_PASSKEY_REGISTRATION` 改回 `"false"`。
5. 再次部署，并用 `/api/auth/status` 确认 `registrationOpen:false`。

第一个注册用户会成为 admin。admin 可以在系统内禁用用户。不要设置 `MAX_USERS`，用户明确要求注册期开放注册、不限制人数。

Passkey 注意事项：

- `RP_ID` 与域名绑定，改域名会影响已有 passkey。
- Bitwarden 兼容性很重要：不要限定 `authenticatorAttachment`，attestation 使用 `none`，登录应显式调用 `navigator.credentials.get()`。

## 数据模型

D1 表：

- `users`
- `passkey_credentials`
- `auth_challenges`
- `sessions`
- `pastes`

关键索引：

- `pastes.expires_at`
- `pastes.owner_user_id`
- `sessions.user_id`
- `sessions.expires_at`
- `auth_challenges.expires_at`

paste 记录中保存：

- 密文
- 加密参数
- 过期时间
- 阅后即焚标记
- 是否需要查看密码的公开标记
- 创建者 ID
- 文本大小和语言

不要向服务端新增明文字段、查看密码字段、URL fragment key 字段。

## 安全边界

以下真实敏感文件只在当前任务需要实际运行、连接或认证时读取：

- `.env`
- `.env.local`
- `.env.dev`
- `.env.development`
- `.env.test`
- `.env.production`
- `*.pem`
- `*.key`
- `*.crt`
- `id_rsa`
- `*.keystore`
- `secrets.json`
- `credentials.json`
- `auth.json`

使用要求：

- 只了解变量名和格式时读取 `.env.example` 等模板文件，不搜索与任务无关的私密资料。
- 通过环境变量、现有配置或程序直接加载真实值；终端、日志和回复只保留脱敏信息，不把秘密值拼进命令行。
- 不把秘密值写入代码、文档或提交；示例使用环境变量引用或占位符。
- 缺少必要配置时说明缺失项，不要求用户在对话中粘贴真实密钥，不把模拟结果当成真实验证通过。

Cookie/session 约定：

- 登录 session 使用随机 token。
- 服务端只保存 token hash。
- Cookie 使用 `HttpOnly`、`Secure`、`SameSite=Lax`。
- 父域名下其他站点的 cookie 也会随请求发来，解析时遇到无法解码的值保留原文，不能让请求失败。

同源保护：

- 非 GET API 请求会检查 `Origin`。
- 生产 CSP 保持严格，不要为了方便调试而全局放宽。

## 加密和 URL 规则

URL：

- 普通 paste：`/p/:id#<key>`
- 阅后即焚：`/p/:id#-<key>`

fragment 不会发送到服务端。二维码只包含完整 URL，不包含查看密码。

阅后即焚查看流程：

- 前端先识别 `#-` 并提示确认。
- 用户确认后通过 `POST /api/pastes/:id/consume` 请求 API；普通 GET 不得删除阅后即焚记录。
- 服务端读取 burn paste 时应做到取回记录后删除。
- 过期记录读取时删除并返回统一 404。

大小限制：

- 明文 UTF-8 不超过 1MB。
- 大文本超过高亮阈值时降级为纯文本显示。
- 创建接口 JSON 上限为 2 MiB，其他需要解析 JSON 的接口为 64 KiB，按实际读取字节限制，超限返回 413。

停用用户必须在同一个 D1 batch 中撤销该用户的全部 session，重新启用后需要重新登录。

## UI 和产品约束

默认语言为简体中文，不做浏览器语言检测。

首屏就是编辑器或登录/注册状态，不做营销页。

必须保留：

- 密码保护
- 过期时间，默认 6 小时
- 阅后即焚
- 桌面优先，同时移动端高质量适配
- 创建成功后显示复制链接、二维码、过期信息、密码保护状态、阅后即焚状态

不实现：

- Markdown/HTML 粘贴
- 预览功能
- 文件/图片/PDF/媒体上传
- 翻译系统

过期选项必须保持：

- 10 分钟
- 30 分钟
- 1 小时
- 3 小时
- 6 小时
- 12 小时
- 1 天
- 3 天
- 1 周

不要添加永久保存。

## 维护准则

- 优先保持零知识模型和小而清晰的功能面。
- 改认证、加密、删除、阅后即焚、过期清理逻辑前，先通过相关代码、调用关系、复现结果或现有测试取得直接证据；改动后运行现有测试，并在本地实际走一遍受影响的流程。
- 不要把查看密码、明文、URL fragment key 发给 Worker。
- 新增依赖前先确认 `pnpm-lock.yaml`，使用 `pnpm`。
- 新增 Cloudflare binding 或 `vars` 后运行 `pnpm cf-types`。
- 修改 D1 schema 时手写新的编号 SQL migration 文件放到 `migrations/` 目录，不要直接改已上线 migration 的语义。
- 变更 UI 后至少检查 375px 宽移动视口是否没有水平滚动和控件重叠。
- Shiki 使用细粒度懒加载，不要改回整包 `createHighlighter` 导入。
- 换行符统一 LF。

## 最小验收清单

常规改动：

```bash
pnpm typecheck
pnpm test
pnpm build
```

Cloudflare 配置或 Worker 改动：

```bash
pnpm cf-types
cf deploy --dry-run
```

部署后 smoke test：

```bash
curl -sS https://bin.lainbo.dev/api/config
curl -sS https://bin.lainbo.dev/api/auth/status
```

注册窗口关闭状态应返回：

```json
{"authenticated":false,"registrationOpen":false,"user":null}
```
