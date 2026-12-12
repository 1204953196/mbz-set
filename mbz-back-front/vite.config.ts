import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'

/**
 * Vite 配置。
 *
 * 后端未开启 CORS，所以本地开发用 dev server 代理把请求转发到后端，
 * 前端代码里始终用相对路径（/api/v1），生产环境由网关做同样的转发。
 * 代理目标通过环境变量 VITE_BACKEND_URL 配置，默认指向本机后端。
 */
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const backendUrl = env.VITE_BACKEND_URL || 'http://127.0.0.1:8000'

  return {
    plugins: [vue()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      port: 5173,
      /**
       * 排除编辑器「原子写入」留下的临时文件。
       *
       * VS Code / CodeBuddy 系编辑器保存时会先在同目录建
       * `.Foo.vue.<pid>.<uuid>.tmpdir/Foo.vue.tmp`，写完再 rename 覆盖源文件。
       * chokidar 会尝试 watch 这个临时文件，在 Windows 上撞到 EBUSY
       * （resource busy or locked）；而 FSWatcher 的 error 事件没有监听者，
       * 异常会直接把整个 dev server 进程带崩。
       *
       * 只忽略临时产物，真实源码的热更新不受影响。
       */
      watch: {
        ignored: ['**/*.tmp', '**/*.tmpdir/**', '**/.*.tmpdir/**', '**/.*.tmp*', '**/.~*'],
      },
      proxy: {
        // 后端统一前缀 /api/v1（健康检查 /api/v1/health 也在其中）
        '/api': { target: backendUrl, changeOrigin: true },
      },
    },
  }
})
