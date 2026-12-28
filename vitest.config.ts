import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  resolve: { alias: { "@": root } },
  test: {
    include: ["verifier/**/*.test.ts"],
    globalSetup: ["verifier/global-setup.mts"],
    // 判分要稳：五组用例按文件串行，浏览器与数据库资源不并发抢用。
    fileParallelism: false,
    testTimeout: 120000,
    hookTimeout: 300000,
    environment: "node",
  },
});
