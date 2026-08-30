# Read Frog — local-only fork

AI 语言学习浏览器插件（上游 read-frog 的本地化硬隔离分叉）：段落翻译、悬浮球、划词工具条、AI 笔记等。所有 AI 调用仅走本机 loopback 的 OpenAI-compatible 服务：**零出网、无遥测、无云端账号**。

## 核心约束

- AI provider 只允许 `openai-compatible`，baseURL 必须 loopback（入口 `src/utils/security/is-loopback-origin.ts`）
- 配置 SSOT：`chrome.storage.local` 键 `config`，zod 校验 + 增量迁移（`src/utils/config/`）
- 出网护栏：`pnpm check:local-only`（与 `local-only-guard.test.ts` 保持同步）
- 图标离线化：改动 tabler 图标后运行 `pnpm gen:icons`

## 常用命令

| 命令                                 | 说明                                                    |
| ------------------------------------ | ------------------------------------------------------- |
| `pnpm install`                       | 安装依赖（postinstall 自动 `wxt prepare`）              |
| `pnpm dev`                           | WXT 开发模式（Chrome）                                  |
| `pnpm dev:edge` / `pnpm dev:firefox` | 其他目标浏览器                                          |
| `pnpm build`                         | 产物 `.output/chrome-mv3`                               |
| `pnpm test`                          | vitest 单元测试                                         |
| `pnpm test:e2e`                      | Playwright 真实浏览器冒烟（运维说明见 `e2e/README.md`） |
| `pnpm lint` / `pnpm fmt:check`       | 类型感知 lint / 格式检查                                |

## 文档索引

- `docs/local-only/` — 安全审计、本地化设计、TDD 实施计划
- `e2e/README.md` — E2E 冒烟如何运行（SSOT）
- `AGENTS.md` — 开发约定与测试注意

## 安装使用

```sh
pnpm build
```

在 Chrome `chrome://extensions` 开启开发者模式 → Load unpacked → 选择 `.output/chrome-mv3`。首次使用在 Options 页配置本地 AI 服务（loopback 地址）。
