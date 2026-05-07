import { createApp } from "vue";
import { createPinia } from "pinia";
import router from "./router";
import App from "./App.vue";
import "./styles/global.css";
import { useSettingsStore } from "./stores/settings";
import { useInterviewStore } from "./stores/interview";

const app = createApp(App);
const pinia = createPinia();
app.use(pinia);
app.use(router);
app.mount("#app");

// 应用启动后加载持久化设置
useSettingsStore().loadSettings();
useInterviewStore().loadInterview();
