// 真实捕获一个 "Sentry 式" 前端报错事件。
//
// 流程：import 已打包的 minified 产物 → 调用公式触发真实 TypeError →
//       解析 error.stack 得到压缩产物里的 filename/lineno/colno →
//       组装成 Sentry 标准事件 JSON 写到本仓库根目录 sample_sentry_event.json。
//
// 这样后端用 sourcemap 反解时，generated 位置与真实构建产物完全一致，端到端可复现。
//
// 优化: 真实场景里这个事件来自 Sentry（前端 SDK 上报）。线上可改为通过 Sentry API
//       拉取最新 issue，或用 Sentry webhook 推送到后端，再走同样的 sourcemap 反解逻辑。

import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, basename } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = join(__dirname, ".."); // test-frontend/
const bundlePath = join(projectRoot, "dist", "position-value.mjs");

if (!existsSync(bundlePath)) {
  console.error(`找不到构建产物：${bundlePath}\n请先执行 \`npm run build\`。`);
  process.exit(1);
}

// 动态 import 压缩后的 ESM 产物。
const mod = await import(pathToFileURL(bundlePath).href);

// 解析单条 V8 堆栈行： "at func (file:///...:line:col)" 或 "at file:///...:line:col"
function parseFrame(line) {
  const m = line.match(/^\s*at\s+(?:(.+?)\s+\()?(.+?):(\d+):(\d+)\)?\s*$/);
  if (!m) return null;
  const [, fn, file, lineno, colno] = m;
  return {
    function: fn || "<anonymous>",
    file,
    lineno: Number(lineno),
    colno: Number(colno),
  };
}

// 触发真实报错并捕获堆栈。
let err;
try {
  // SOLUSDT 不在合约规格表里 → calcPositionValue 内部读取 undefined.multiplier 抛错
  mod.calcPositionValue("SOLUSDT", 2, 150);
} catch (e) {
  err = e;
}

if (!err) {
  console.error("预期会抛错，但没有捕获到异常。请检查 positionValue.ts 是否仍保留演示缺陷。");
  process.exit(1);
}

const rawFrames = String(err.stack)
  .split("\n")
  .slice(1) // 第一行是 "TypeError: ..."，跳过
  .map(parseFrame)
  .filter(Boolean);

// 只保留指向本应用打包产物的帧，并把本地 file:// 路径换成线上式 URL（保留 basename）。
// Sentry 帧的 lineno/colno 是 1-based —— 后端反解时会转换为 sourcemap 的 0-based。
const DEPLOY_BASE = "https://app.example.com/assets";
const appFrames = rawFrames
  .filter((f) => f.file.includes("position-value.mjs"))
  .map((f) => ({
    filename: `${DEPLOY_BASE}/${basename(f.file)}`,
    function: f.function,
    lineno: f.lineno,
    colno: f.colno,
    in_app: true,
  }));

if (appFrames.length === 0) {
  console.error("未能从堆栈中解析到应用帧，堆栈如下：\n" + err.stack);
  process.exit(1);
}

// Sentry 约定：frames 数组从外层调用栈到崩溃点（oldest-first），V8 是 newest-first，反转。
appFrames.reverse();

const event = {
  event_id: "demo-" + Date.now().toString(16),
  timestamp: new Date().toISOString(),
  platform: "javascript",
  level: "error",
  release: "test-frontend@1.0.0",
  environment: "production",
  // 可选：上层业务上下文，分析时对模型很有用。
  tags: { feature: "position-value", page: "/contract/positions" },
  request: { url: "https://app.example.com/contract/positions" },
  exception: {
    values: [
      {
        type: err.name || "Error",
        value: err.message,
        stacktrace: { frames: appFrames },
      },
    ],
  },
};

// 写到本仓库根目录作为离线样例。本前端是独立仓库，不再跨写到 agent 仓库；
// agent(rag) 通过相对路径 ../rag-test-frontend/sample_sentry_event.json 读取它。
const outPath = join(projectRoot, "sample_sentry_event.json");
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(event, null, 2), "utf8");

console.log("已捕获报错并写出 Sentry 事件：");
console.log("  类型 :", event.exception.values[0].type);
console.log("  信息 :", event.exception.values[0].value);
console.log("  崩溃帧:", JSON.stringify(appFrames[appFrames.length - 1]));
console.log("  输出 :", outPath);
