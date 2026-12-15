import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vitest/config";
import vue from "@vitejs/plugin-vue";

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url))
    }
  },
  server: {
    port: 5173,
    proxy: {
      "/practice-upstream": {
        target: "https://www.mbz-edu.cn",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/practice-upstream/, "")
      },
      // 优先匹配平台完整接口，避免营销联调脚本的 /api 代理拦截所有模块。
      "/api/v1": {
        target: "http://127.0.0.1:8000",
        changeOrigin: true
      }
    }
  },
  build: {
    outDir: "dist",
    sourcemap: false,
    chunkSizeWarningLimit: 1500
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/__tests__/setup.ts"],
    include: ["src/**/*.spec.ts"]
  }
});
