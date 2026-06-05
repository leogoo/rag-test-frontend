# rag-test-frontend

配套 [rag](../rag) 报错定位 Agent 的**独立测试前端**。只维护一条「合约持仓价值计算公式」，
用来打包产出 **sourcemap** 并制造一个真实的前端报错，供 Agent 做「Sentry 报错 → sourcemap 定位」演示。

> 这是一个独立 Git 仓库（与 agent 仓库 `rag` 平级），可单独传 GitHub，
> 以便后续接入**真实 Sentry + GitHub 集成**，跑和生产一致的链路。

## 公式
线性（USDT 本位）合约持仓价值 `= |size| × multiplier × markPrice`，详见
[`rag/docs/position-value-formula.md`](../rag/docs/position-value-formula.md)（产品文档 = Agent 的 RAG 语料）。

`src/positionValue.ts` 特意保留一个真实缺陷：未知 symbol 没有合约规格、未兜底，
读取 `spec.multiplier` 抛 `TypeError` —— 这是被定位的目标。

## 两种用法

### A. 离线 Demo（当前默认，无需 Sentry）
```bash
npm install
npm run build      # 产出 dist/position-value.mjs(+.map)（lib 模式，便于 node 捕获）
npm run capture    # 真实触发报错，写出 ./sample_sentry_event.json
```
平级的 `rag` Agent 通过 `../rag-test-frontend/dist` 与 `../rag-test-frontend/sample_sentry_event.json` 读取。

### B. 真实 Sentry + GitHub（生产一致，已接入）
已内置 `@sentry/browser`（`src/main.ts` 初始化）+ `@sentry/vite-plugin`（`vite.config.ts`）。
以 `hidden` sourcemap 构建并上传 Sentry，release 用 git commit SHA 并关联 commit：

```bash
cp .env.example .env   # 填 VITE_SENTRY_DSN 等
git add -A && git commit -m wip && git push
export SENTRY_RELEASE=$(git rev-parse HEAD) VITE_SENTRY_RELEASE=$(git rev-parse HEAD)
export SENTRY_ORG=... SENTRY_PROJECT=... SENTRY_AUTH_TOKEN=... VITE_SENTRY_DSN=...
npm run build:sentry     # 产出 dist-sentry/ + 上传 sourcemap（无 token 则只构建不上传）
npm run preview:sentry    # 本地服务压缩产物，点按钮触发报错 → Sentry 自动符号化
```

Agent 端再配 `SENTRY_*`/`GITHUB_*` 即可拉取分析。完整步骤见 `../rag/README.md`「生产接入」。

## 脚本
| 命令 | 作用 |
| --- | --- |
| `npm run dev` | 本地开发（浏览器手动触发） |
| `npm run build` | 离线 lib 打包（minified + sourcemap → `dist/`） |
| `npm run capture` | 触发报错并生成 `sample_sentry_event.json` |
| `npm run build:sentry` | 应用打包 + hidden sourcemap，上传 Sentry（→ `dist-sentry/`） |
| `npm run preview:sentry` | 预览 `dist-sentry/` 产物 |
