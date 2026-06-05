import { defineConfig } from "vite";

// 两种构建目标：
//
//  1) 默认（离线 Demo）—— lib 模式：产出 dist/position-value.mjs(+.map)，
//     供 node 捕获脚本 import、供 rag Agent 离线读取 sourcemap。
//        npm run build
//
//  2) sentry（生产一致）—— 应用模式：产出 dist-sentry/ 的压缩产物 + hidden sourcemap，
//     用 @sentry/vite-plugin 把 sourcemap 上传到 Sentry，release 用 git commit SHA 并关联 commit。
//        SENTRY_RELEASE=$(git rev-parse HEAD) \
//        SENTRY_ORG=... SENTRY_PROJECT=... SENTRY_AUTH_TOKEN=... \
//        npm run build:sentry
//
// 用 async + 动态 import 加载插件：离线构建不依赖该插件即可工作。
export default defineConfig(async () => {
  const sentryMode = process.env.BUILD_TARGET === "sentry";

  if (sentryMode) {
    // 仅当提供了 AuthToken 才启用上传插件；否则只产出应用构建（便于无凭证时本地试跑）。
    const plugins = [];
    if (process.env.SENTRY_AUTH_TOKEN) {
      const { sentryVitePlugin } = await import("@sentry/vite-plugin");
      plugins.push(
        sentryVitePlugin({
          org: process.env.SENTRY_ORG,
          project: process.env.SENTRY_PROJECT,
          authToken: process.env.SENTRY_AUTH_TOKEN,
          // release = git commit SHA，并自动关联 commit（让报错能追溯到确切代码版本）。
          // 线上需修改: CI 里跑，token 走密钥管理，不要在本地长期持有。
          release: {
            name: process.env.SENTRY_RELEASE,
            setCommits: { auto: true },
          },
          // 上传后删除本地 .map，避免随产物部署出去。
          sourcemaps: { filesToDeleteAfterUpload: ["**/*.map"] },
          telemetry: false,
        }),
      );
    }
    return {
      build: {
        outDir: "dist-sentry",
        emptyOutDir: true,
        // 生产用 hidden：生成 .map 但产物里不引用，上传 Sentry 后从产物删除，防源码泄露。
        sourcemap: "hidden",
      },
      plugins,
    };
  }

  // 默认：离线 lib 模式（供 node 捕获 + Agent 离线读取 sourcemap）。
  return {
    build: {
      outDir: "dist",
      emptyOutDir: true,
      sourcemap: true,
      minify: "esbuild",
      lib: {
        entry: "src/positionValue.ts",
        formats: ["es"],
        fileName: () => "position-value.mjs",
      },
    },
  };
});
