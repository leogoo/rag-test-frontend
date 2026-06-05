import { defineConfig } from "vite";

// 以 library 模式打包：产出一个 minified 的 ESM bundle + sourcemap。
// 这样既能模拟"线上压缩后的前端代码"，又能被 node 直接 import 来真实捕获报错堆栈。
export default defineConfig({
  build: {
    outDir: "dist",
    emptyOutDir: true,
    // 关键：产出 sourcemap（含 sourcesContent），供后端反解 minified 堆栈。
    // 线上需修改: 生产环境通常 sourcemap: 'hidden'，并把 .map 上传到 Sentry 后从产物中剔除，
    //            避免源码泄露；本 Demo 为了离线演示直接产出在 dist 下。
    sourcemap: true,
    minify: "esbuild",
    lib: {
      entry: "src/positionValue.ts",
      formats: ["es"],
      fileName: () => "position-value.mjs",
    },
  },
});
