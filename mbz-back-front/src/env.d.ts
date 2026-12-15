/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 开发时代理转发的后端地址，见 .env */
  readonly VITE_BACKEND_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<{}, {}, any>
  export default component
}
