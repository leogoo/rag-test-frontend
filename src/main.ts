// 浏览器手动演示入口（仅 `vite dev`）。生产打包走 lib 模式，不会用到此文件。
import { calcPositionValue } from "./positionValue";

const out = document.getElementById("out") as HTMLPreElement;

document.getElementById("ok")?.addEventListener("click", () => {
  const v = calcPositionValue("BTCUSDT", 2, 60000);
  out.textContent = `BTCUSDT 持仓价值 = ${v} USDT`;
});

document.getElementById("bug")?.addEventListener("click", () => {
  // 未知 symbol → 触发 TypeError。线上这里会被 Sentry 自动捕获并上报压缩后的堆栈。
  // 优化: 真实项目里应接 @sentry/browser 并配置 release + 上传 sourcemap。
  const v = calcPositionValue("SOLUSDT", 2, 150);
  out.textContent = String(v);
});
