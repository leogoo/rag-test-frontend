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

### B. 真实 Sentry + GitHub（生产一致，待接入）
计划：`@sentry/browser` 上报 + `@sentry/vite-plugin` 以 `hidden` sourcemap 上传 Sentry，
release 用 git commit SHA 并关联 commit；Agent 经 Sentry API/webhook 取已符号化事件，
再按 release→SHA 从 GitHub 取源码。步骤见 `rag` 仓库 README 的「生产接入」一节。

## 脚本
| 命令 | 作用 |
| --- | --- |
| `npm run dev` | 本地开发（浏览器手动触发） |
| `npm run build` | 打包（minified + sourcemap） |
| `npm run preview` | 预览打包产物 |
| `npm run capture` | 触发报错并生成 `sample_sentry_event.json` |
