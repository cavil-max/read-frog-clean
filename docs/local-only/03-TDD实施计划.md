# TDD 实施计划（本地化硬隔离改造）

> 配套文档：`01-安全审计报告.md`、`02-本地化改造设计.md`。
> 总原则：**先写失败测试（RED）→ 最小实现（GREEN）→ 重构（REFACTOR）**；每个里程碑以全量测试绿 + lint + type-check 收尾。
> 测试约定（详见探索报告 exp-3）：Vitest + WxtVitest；`__tests__/` 同目录放置；fetch 用 `vi.stubGlobal`；AI SDK 用 `vi.hoisted` + `vi.mock`；无快照。E2E 冒烟独立于 Vitest，见 `e2e/README.md`。

## 0. 前置环境（一次性）

1. Node ≥ 26.7（`devEngines.onFail: download` 自动处理）、pnpm 11.22。
2. `pnpm install --frozen-lockfile`（当前 checkout 未装依赖）。删除依赖的里程碑后需重新 install 更新 lockfile。
3. 标准验证命令：`SKIP_FREE_API=true pnpm test`、`pnpm test:e2e`（真实 Chromium 冒烟，运行说明见 `e2e/README.md`）、`pnpm lint`、`pnpm type-check`、`pnpm fmt:check`。
4. 备注：本 fork 不上游发布，按 AGENTS.md 不创建 changeset（如需发布流程再补）。

---

## M1 · 安全护栏（loopback 工具 + schema 校验）

**RED（先写）**

- `src/utils/security/__tests__/is-loopback-origin.test.ts`
  - `isLoopbackOrigin("http://127.0.0.1:11434/v1")` → true；`http://localhost:1234/v1` → true；`https://localhost:8443/v1` → true；IPv6 `http://[::1]:8080/v1` → true。
  - `https://api.openai.com/v1` → false；`http://192.168.1.5:11434/v1` → false（硬隔离只认本机）；空串/非法 URL → false。

**GREEN**

- 新增 `src/utils/security/is-loopback-origin.ts`：`new URL()` 解析 hostname ∈ {`localhost`,`127.0.0.1`,`[::1]`,`::1`}。

**RED**

- `src/types/config/__tests__/config-loopback-baseurl.test.ts`
  - `openai-compatible` 配置 `baseURL: "https://api.example.com/v1"` 时 `configSchema.safeParse` 失败且错误路径指向 `baseURL`；loopback 地址通过。

**GREEN**

- `schemas.ts` 中 `openai-compatible` schema 增加 `baseURL` 的 `z.string().refine(isLoopbackOrigin, ...)`（复用 M1 工具）。

**收尾**：全量测试绿。

---

## M2 · 遥测与云端功能剥离（删除型工作，护栏测试先行）

**RED（先写护栏测试，表达"这些代码不应存在"）**

- `src/utils/security/__tests__/local-only-guard.test.ts`（用 fs 扫描，作为架构守护测试长期保留）：
  1. `src/` 内 `.ts/.tsx` 文件不含 `posthog` 引用；不含 `google-drive`、`better-auth`、`@orpc` 引用。
  2. `package.json` 不含：`posthog-js`、`better-auth`、`@orpc/client`、`@orpc/tanstack-query`、`@read-frog/api-contract`。
  3. `src/utils/auth`、`src/utils/google-drive`、`src/utils/orpc` 目录不存在。
- **计划调整**：全量 `https://` 字面量白名单扫描推迟到 M4/M5（provider baseURL 等字面量在 M4 才删除，M2 结束时尚有合法存量），届时作为护栏扩展加入本文件。

**GREEN（删除实现，同时删除对应旧测试）**

- 遥测：删 `background/analytics.ts`、`utils/analytics.ts`、`utils/analytics-provider.ts`、`utils/constants/analytics.ts`、`utils/atoms/analytics.ts`、`types/analytics.ts`、设置页 analytics UI、`trackFeatureUsedEvent` 消息与调用点。
- 账号/云同步：删 `utils/auth/*`、`utils/google-drive/*`、`hooks/use-google-drive-auth.ts`、notebase 云端部分、`use-export-config.ts` Drive 分支。
- hosted AI/oRPC：删 `utils/orpc/*`、`background-stream.ts` built-in 分支、`hosted-ai-status` handler、`env/shared.ts` 中 `WXT_API_URL` 等。
- 其他外联：删 `utils/blog.ts`、`utils/featurebase.ts`、`background/uninstall-survey.ts`、guide 跳转、`entitlement.ts`、`whats-new-footer.tsx`、`blog-notification.tsx`。
- 依赖：`package.json` 移除对应包，`pnpm install` 更新 lockfile。
- 每删一处，同步删除/改写其 `__tests__`；护栏测试逐步转绿。

**收尾**：全量测试绿 + lint + type-check（此里程碑删除量大，若 UI 入口删除破坏布局，记录待 @designer 修）。

---

## M3 · 本地 TTS（Web Speech API）—— 纯 TDD 新功能

**RED**

- `src/utils/tts-playback/__tests__/speech-synthesis-adapter.test.ts`（jsdom + mock `speechSynthesis`/`SpeechSynthesisUtterance`）：
  - `speak(text, { lang, rate, pitch, voiceURI })` 创建 utterance 并调用 `speechSynthesis.speak`。
  - `pause/resume/cancel` 正确转发。
  - 按语言码匹配 voice：优先 `lang` 前缀匹配（`zh-CN` → `zh*`），无匹配回退默认 voice。
  - `onend/onerror` 事件映射为 Promise/回调状态。

**GREEN**

- 新增 `src/utils/tts-playback/speech-synthesis-adapter.ts`。

**RED**

- `use-text-to-speech` 相关测试：消息协议 `speechSynthesize` 取代 `edgeTtsSynthesize`；播放上下文在页面/offscreen。

**GREEN**

- 替换 hook 与 background 消息链路；删除 `utils/server/edge-tts/*`（含硬编码密钥）、`entrypoints/background/edge-tts.ts`、`types/edge-tts.ts`；TTS 设置页 voice 列表改 `getVoices()`；同步删除旧测试。

**收尾**：全量绿。

---

## M4 · Provider 精简与默认本地化

**RED**

- 更新 `src/utils/constants/__tests__/providers.test.ts`：
  - `DEFAULT_PROVIDER_CONFIG` 仅含 `openai-compatible`；`DEFAULT_PROVIDER_CONFIG_LIST` 长度 1；默认 baseURL 为 loopback 占位。
  - `apiProviderConfigItemSchema.parse` 仅接受 `openai-compatible` 类型。
- 更新 `src/types/config/__tests__/config-provider-enabled.test.ts` 与 feature-provider 相关测试：各 feature 默认 provider 为本地 provider。
- 更新 `src/utils/providers/__tests__/model.test.ts`：仅 mock `@ai-sdk/openai-compatible`；非 openai-compatible 配置类型不可达（类型层面删除后由 TS 保证）。

**GREEN**

- `model.ts` 工厂表清空、match 仅留 openai-compatible；删除 ollama 特判；`constants.ts`/`models.ts`/`provider-ids.ts`/`feature-providers.ts`/`config.ts` 按设计文档 B 节精简；默认翻译 provider 指向本地；新增配置迁移脚本（`migration-scripts/`）过滤存量非本地 provider + 迁移测试（`__tests__/`）。
- 删除其余 provider 相关测试（Azure/Bedrock/ollama/openai 等），删除 `provider-specific-settings.ts`。

**收尾**：全量绿；确认 `ai.test.ts` 等 LLM 翻译链路测试仍通过（mock `ai` 不变）。

---

## M5 · Manifest/CSP 收紧 + 日志脱敏

**RED**

- `src/utils/security/__tests__/manifest-policy.test.ts`：`MANIFEST_HOST_PERMISSIONS` 仅 loopback；`EXTENSION_PAGES_CSP` 含 `connect-src` 且仅 loopback。
- `src/entrypoints/background/__tests__/proxy-fetch-logging.test.ts`：`sanitizeRequestLog` 对含 query/body 的请求不返回 query/body。

**GREEN**

- 新增 `src/utils/security/manifest-policy.ts` 导出 host_permissions 与 CSP 常量（wxt.config.ts 引用，避免配置与测试漂移）。
- `wxt.config.ts`：host_permissions 收窄；新增 CSP；`cookies` 权限删除。
- `proxy-fetch.ts` 日志脱敏。
- 验证 CSP 端口通配（`http://localhost:*`）在 Chrome/Firefox 的实际行为（风险 R3）；不支持则改显式端口列表并同步更新测试与文档。

**收尾**：全量绿 + 构建。

---

## M6 · 构建验证与手动验收（非 TDD）

1. `pnpm build`（Chrome）→ 产物 manifest 检查：host_permissions/CSP 符合 M5。
2. `pnpm zip:firefox` 构建通过。
3. 手动验收清单（按设计文档第 6 节 DoD 逐条执行）：
   - 本地端点填用户部署地址（例 `http://127.0.0.1:PORT/v1`）→ 页面翻译/划词/字幕/分析可用。
   - DevTools Network：除 loopback 外零请求。
   - TTS 本地语音可播放；设置页无账号/同步/云端项。
   - 填写公网 baseURL 被表单拒绝。
4. 固化扫描脚本（`scripts/check-local-only.mjs`：grep https 白名单 + 依赖黑名单），可加入 CI/脚本，作为 DoD 第 1 条的实现。

---

## 里程碑依赖关系

```
M0(环境) → M1 → M2 ─┬→ M4 → M5 → M6
                  └→ M3 ─┘
```

- M2 与 M3 互不重叠（遥测/云端 vs TTS），可并行推进（不同 @fixer 车道）。
- M4 依赖 M2 完成（provider 删除会触碰 background-stream 等 M2 已改文件）。
- M5 依赖 M4（provider 收敛后才好定 CSP/权限终态）。
- 每里程碑完成 = 测试绿 + lint + type-check + 文档同步更新执行记录。

---

## 执行记录（实际完成情况）

| 里程碑                 | 状态 | 关键产出                                                                                                                                                                                                                                                                                                                                                                                                                                                   | 偏差与备注                                                                                                                                                                             |
| ---------------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M0 环境准备            | ✅   | `pnpm install --frozen-lockfile`；基线 287 文件 / 2795 测试绿                                                                                                                                                                                                                                                                                                                                                                                              | Node 24 实际可用（`devEngines` 未阻塞）                                                                                                                                                |
| M1 安全护栏            | ✅   | `isLoopbackOrigin` 工具 + openai-compatible baseURL zod refine，默认占位改 `http://127.0.0.1:11434/v1`；+13 测试                                                                                                                                                                                                                                                                                                                                           | 按计划完成                                                                                                                                                                             |
| M2 遥测与云端剥离      | ✅   | 架构护栏测试（`local-only-guard.test.ts`）；删除 80 文件：PostHog 全套、账号/OAuth/Drive、oRPC/hosted AI、notebase 云端、博客/反馈/卸载调查、posthog/better-auth/@orpc/api-contract 依赖                                                                                                                                                                                                                                                                   | 护栏词表仅含 M2 范围 token；hosted 残留留到 M4                                                                                                                                         |
| M3 本地 TTS            | ✅   | `speech-synthesis-adapter`（speak/pause/resume/cancel/listVoices）+ hook 直连改造；edge-tts 全套删除（含硬编码密钥）、offscreen 目录删除；TTS 配置改为 voiceURI/voiceLang                                                                                                                                                                                                                                                                                  | 会话曾挂起于文件读取，取消后以续作恢复完成；真实浏览器语音行为列入 M6 手动验收                                                                                                         |
| M4 Provider 收缩       | ✅   | 仅存 `openai-compatible`（工厂表清空、类型系统收缩）；免费翻译 API 删除；built-in id/hosted 残留清除；迁移链新增 v100→v101；22 个云端 `@ai-sdk/*` + `ai-sdk-ollama` 移除；约 45 个测试文件改造/删除                                                                                                                                                                                                                                                        | 执行中 fixer 会话两次静默中断，恢复分 A（编译转绿）B（测试修复）两车道完成；DeepLX 死代码在 M6 补清                                                                                    |
| M5 Manifest/CSP + 日志 | ✅   | `manifest-policy.ts`（权限白名单 + CSP 常量）+ 护栏测试；proxy-fetch 日志脱敏（`sanitizeProxyFetch*`）+ auth-cookie 死代码删除；`cookies`/`identity` 权限移除；`WXT_AUTH_COOKIE_DOMAINS` 删除                                                                                                                                                                                                                                                              | host_permissions 策略修订为**应用层硬隔离**（用户确认），见设计文档 E 节                                                                                                               |
| M6 构建验证            | ✅   | Chrome 构建 + Firefox zip 通过；产物 manifest 校验（权限/CSP 正确）；`scripts/check-local-only.mjs` 固化扫描（CI 可用）；DeepLX 死代码与 hosted envelope 变体补删；@designer UI 复核                                                                                                                                                                                                                                                                       | 手动验收清单交用户执行                                                                                                                                                                 |
| M7 零外连闭环          | ✅   | iconify 离线白名单（`pnpm gen:icons` 生成 `src/utils/iconify/generated-icons.ts`，74 图标，仅 tabler）+ `setFetch` 拒绝桩（`offline.ts`）+ SSOT 测试；backgroundFetch 通用代理栈整体删除（proxy-fetch/proxy-fetch-logging/background-fetch-client/background-asset-url/session-cache/types，见设计文档 D9）；provider logo 改直接 `<img>`；`uninstallSurveyUrl` 与 Firefox `data_collection_permissions` 清理；守卫两处加禁词 `setFetch`/`backgroundFetch` | 4 个非 tabler 图标换 tabler 品牌等价；自定义动作图标输入收紧为白名单校验、帮助弹层删除（用户确认白名单子集方案）；守卫 token 扫描与 check 脚本豁免策略对齐；浏览器手动冒烟留待用户执行 |

最终门禁基线：**253 文件 / ~2353 测试全绿，type-check / lint / fmt 零错误，扫描脚本零违规**（以仓库当前实测为准）。
