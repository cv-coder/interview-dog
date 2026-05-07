<script setup lang="ts">
import { ref, computed } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { WebviewWindow } from "@tauri-apps/api/webviewWindow";
import { useInterviewStore } from "../stores/interview";
import { useSettingsStore } from "../stores/settings";
import ResumeUpload from "../components/ResumeUpload.vue";
import Settings from "../components/Settings.vue";

const interview = useInterviewStore();
const settings = useSettingsStore();
const activeTab = ref<"resume" | "settings">("resume");

const canStart = computed(
  () => settings.apiKey && interview.resumeText
);

async function startInterview() {
  try {
    interview.startInterview();
    const floating = new WebviewWindow("floating", {
      url: "/floating",
      title: "面试狗 - AI助手",
      width: 480,
      height: 600,
      transparent: true,
      decorations: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      x: 50,
      y: 100,
    });
    await floating.once("tauri://error", (e: any) => {
      console.error("Floating window error:", e);
      alert(`悬浮窗创建失败: ${JSON.stringify(e)}`);
    });
    await floating.once("tauri://created", () => {
      console.log("Floating window created successfully");
    });
  } catch (e: any) {
    console.error("startInterview error:", e);
    alert(`开始面试失败: ${e?.message ?? e}`);
  }
}
</script>

<template>
  <div class="main-window">
    <header class="header">
      <div class="logo">
        <span class="logo-icon">🐶</span>
        <h1>面试狗</h1>
        <span class="subtitle">AI面试助手</span>
      </div>
    </header>

    <nav class="tabs">
      <button
        :class="['tab', { active: activeTab === 'resume' }]"
        @click="activeTab = 'resume'"
      >
        📄 简历管理
      </button>
      <button
        :class="['tab', { active: activeTab === 'settings' }]"
        @click="activeTab = 'settings'"
      >
        ⚙️ 设置
      </button>
    </nav>

    <main class="content">
      <ResumeUpload v-if="activeTab === 'resume'" />
      <Settings v-else />
    </main>

    <footer class="footer">
      <div class="status">
        <span v-if="interview.resumeText" class="status-ok">✓ 简历已就绪</span>
        <span v-else class="status-warn">⚠ 请上传简历</span>
        <span v-if="settings.apiKey" class="status-ok">✓ API已配置</span>
        <span v-else class="status-warn">⚠ 请配置API Key</span>
      </div>
      <button
        class="btn-start"
        :disabled="!canStart"
        @click="startInterview"
      >
        🎙️ 开始面试
      </button>
    </footer>
  </div>
</template>

<style scoped>
.main-window {
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: linear-gradient(135deg, var(--bg-primary) 0%, var(--bg-secondary) 100%);
}

.header {
  padding: 20px 24px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.logo {
  display: flex;
  align-items: center;
  gap: 10px;
}

.logo-icon {
  font-size: 32px;
}

.logo h1 {
  font-size: 22px;
  font-weight: 700;
}

.subtitle {
  color: var(--text-secondary);
  font-size: 13px;
  margin-left: 4px;
}

.tabs {
  display: flex;
  padding: 0 24px;
  gap: 4px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

.tab {
  padding: 12px 20px;
  background: none;
  border: none;
  color: var(--text-secondary);
  font-size: 14px;
  cursor: pointer;
  border-bottom: 2px solid transparent;
  transition: all 0.2s;
}

.tab.active {
  color: var(--text-primary);
  border-bottom-color: var(--accent);
}

.tab:hover {
  color: var(--text-primary);
}

.content {
  flex: 1;
  overflow-y: auto;
  padding: 24px;
}

.footer {
  padding: 16px 24px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.status {
  display: flex;
  gap: 16px;
  font-size: 12px;
}

.status-ok {
  color: var(--success);
}

.status-warn {
  color: #ff9800;
}

.btn-start {
  padding: 12px 28px;
  background: var(--accent);
  color: white;
  border: none;
  border-radius: 8px;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-start:hover:not(:disabled) {
  background: #d63851;
  transform: translateY(-1px);
}

.btn-start:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
</style>
