// 浏览器入口。
// - `vite dev` / `npm run build:sentry`（应用模式）会用到此文件；
// - 离线 lib 模式（默认 `npm run build`）不打包此文件。
import * as Sentry from "@sentry/browser";
import { calcPositionValue } from "./positionValue";

// 初始化 Sentry。只有配置了 DSN 才启用（dev/离线时可不配）。
// release 必须与构建时 @sentry/vite-plugin 上传 sourcemap 用的 release 一致（都用 git commit SHA），
// Sentry 才能正确符号化压缩堆栈。
const dsn = import.meta.env.VITE_SENTRY_DSN;
if (dsn) {
  Sentry.init({
    dsn,
    release: import.meta.env.VITE_SENTRY_RELEASE,
    environment: import.meta.env.VITE_SENTRY_ENV ?? "production",
    // 线上需修改: 采样率、PII、tracesSampleRate 等按需配置；这里只演示报错上报。
    tracesSampleRate: 0,
  });
}

const out = document.getElementById("out") as HTMLPreElement;

document.getElementById("ok")?.addEventListener("click", () => {
  const v = calcPositionValue("BTCUSDT", 2, 60000);
  out.textContent = `BTCUSDT 持仓价值 = ${v} USDT`;
});

document.getElementById("bug")?.addEventListener("click", () => {
  // 未知 symbol → 抛 TypeError。不 try/catch，让它冒泡到 window.onerror，
  // 由 Sentry 全局 handler 自动捕获并上报压缩后的堆栈（带 release）。
  const v = calcPositionValue("SOLUSDT", 2, 150);
  out.textContent = String(v);
});
