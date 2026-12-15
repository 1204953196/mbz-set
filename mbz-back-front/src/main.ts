import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import 'element-plus/dist/index.css'
import App from './App.vue'
import { router } from './router'
// 样式分层：令牌 → 基础 → EP 皮肤 → 应用骨架。顺序有意义，不要调换。
// 后台与门户/学习端（mbz-front）一致，只做浅色主题，不再引入深色变量。
import './styles/tokens.css'
import './styles/base.css'
import './styles/element.css'
import './styles/theme.css'

// 组件全量引入：MVP 阶段最省事、可读性也好；后续若要瘦身可换成按需自动导入。
// 显式指定中文包，分页、空状态等内置文案才不会漏出英文。
createApp(App).use(ElementPlus, { locale: zhCn }).use(router).mount('#app')
