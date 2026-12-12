import { createApp } from "vue";
import { createPinia } from "pinia";
import ElementPlus from "element-plus";
import zhCn from "element-plus/es/locale/lang/zh-cn";
import "element-plus/dist/index.css";
// 顺序要求：先 Element Plus 基础样式，再叠全局令牌（tokens.css 覆盖 --el-* 变量），
// 然后是门户主题层与功能承载页共用层（都只引用令牌，不新增色值）。
import "@/styles/tokens.css";
import "@/styles/portal.css";
import "@/styles/feature-page.css";

import App from "@/App.vue";
import router from "@/router";

const app = createApp(App);

app.use(createPinia());
app.use(router);
app.use(ElementPlus, { locale: zhCn });

app.mount("#app");
