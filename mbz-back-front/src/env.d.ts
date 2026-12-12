/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 开发时代理转发的后端地址，见 .env */
  readonly VITE_BACKEND_URL?: string
  /**
   * 咨询侧访问令牌。仅当后端开启 CONSULT_REQUIRE_AUTH 时需要，
   * 会以 X-Consult-Token 发送；未配置则不添加该请求头。
   */
  readonly VITE_CONSULT_TOKEN?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<{}, {}, any>
  export default component
}
