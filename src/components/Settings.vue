<script setup lang="ts">
import { useSettingsStore } from "../stores/settings";
import { useInterviewStore } from "../stores/interview";

const settings = useSettingsStore();
const interview = useInterviewStore();
</script>

<template>
  <div class="settings">
    <section class="section">
      <h3>🔑 API 配置</h3>
      <div class="form-group">
        <label>OpenAI API Key</label>
        <input
          type="password"
          v-model="settings.apiKey"
          placeholder="sk-..."
        />
      </div>
      <div class="form-group">
        <label>API 服务商</label>
        <select v-model="settings.apiProvider">
          <option value="openai">OpenAI / 兼容接口</option>
          <option value="azure">Azure OpenAI</option>
        </select>
      </div>
      <div class="form-group">
        <label>{{ settings.apiProvider === 'azure' ? 'Azure 完整请求 URL' : 'API Base URL' }}</label>
        <input
          type="text"
          v-model="settings.apiBaseUrl"
          :placeholder="settings.apiProvider === 'azure'
            ? 'https://{resource}.openai.azure.com/openai/deployments/{deployment}/chat/completions'
            : 'https://api.openai.com/v1'"
        />
        <span class="hint">
          {{ settings.apiProvider === 'azure'
            ? 'Azure 完整端点 URL，代码不会额外拼接路径'
            : '如使用代理或兼容 API 可修改此地址' }}
        </span>
      </div>
      <div v-if="settings.apiProvider === 'azure'" class="form-group">
        <label>API Version</label>
        <input
          type="text"
          v-model="settings.azureApiVersion"
          placeholder="2024-02-01"
        />
      </div>
      <div class="form-group">
        <label>{{ settings.apiProvider === 'azure' ? 'Chat Deployment 名称' : 'Chat 模型' }}</label>
        <input
          type="text"
          v-model="settings.chatModel"
          :placeholder="settings.apiProvider === 'azure' ? 'gpt-4o（部署名）' : 'gpt-4o'"
        />
      </div>
    </section>

    <section class="section">
      <h3>🎙️ 音频设置</h3>
      <div class="form-group">
        <label>音频源</label>
        <div class="radio-group">
          <label class="radio-item">
            <input type="radio" :checked="interview.captureSource === 'system'" @change="interview.saveCaptureSource('system')" />
            <span>系统声音（面试官）</span>
          </label>
          <label class="radio-item">
            <input type="radio" :checked="interview.captureSource === 'microphone'" @change="interview.saveCaptureSource('microphone')" />
            <span>麦克风（自己）</span>
          </label>
          <label class="radio-item">
            <input type="radio" :checked="interview.captureSource === 'both'" @change="interview.saveCaptureSource('both')" />
            <span>两者都捕获</span>
          </label>
        </div>
      </div>
      <div class="form-group">
        <label>VAD 灵敏度 ({{ (settings.vadThreshold * 100).toFixed(0) }}%)</label>
        <input
          type="range"
          v-model.number="settings.vadThreshold"
          min="0.005"
          max="0.1"
          step="0.005"
        />
        <span class="hint">越低越灵敏，可能误触发；越高需要更大声音</span>
      </div>
      <div class="form-group">
        <label>静音分割时间 ({{ settings.silenceDuration }}ms)</label>
        <input
          type="range"
          v-model.number="settings.silenceDuration"
          min="500"
          max="3000"
          step="100"
        />
        <span class="hint">说话结束后等待多久判断为一句话结束</span>
      </div>
    </section>

    <section class="section">
      <h3>🪟 悬浮窗设置</h3>
      <div class="form-group">
        <label>窗口透明度 ({{ Math.round(settings.floatingOpacity * 100) }}%)</label>
        <input
          type="range"
          v-model.number="settings.floatingOpacity"
          min="0.3"
          max="1"
          step="0.05"
        />
      </div>
    </section>

    <section class="section">
      <h3>🌍 语言</h3>
      <div class="form-group">
        <label>语音识别语言</label>
        <select v-model="settings.language">
          <option value="auto">自动检测</option>
          <option value="zh">中文</option>
          <option value="en">英语</option>
          <option value="ja">日语</option>
        </select>
      </div>
    </section>
  </div>
</template>

<style scoped>
.settings {
  display: flex;
  flex-direction: column;
  gap: 28px;
}

.section h3 {
  font-size: 15px;
  margin-bottom: 14px;
  font-weight: 600;
}

.form-group {
  margin-bottom: 14px;
}

.form-group > label:first-child {
  display: block;
  font-size: 13px;
  color: var(--text-secondary);
  margin-bottom: 6px;
}

.form-group input[type="text"],
.form-group input[type="password"],
.form-group select {
  width: 100%;
  padding: 10px 14px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 8px;
  color: var(--text-primary);
  font-size: 14px;
  outline: none;
  transition: border-color 0.2s;
}

.form-group input:focus,
.form-group select:focus {
  border-color: var(--accent);
}

.form-group select {
  appearance: none;
  cursor: pointer;
}

.form-group input[type="range"] {
  width: 100%;
  accent-color: var(--accent);
}

.hint {
  display: block;
  font-size: 11px;
  color: var(--text-secondary);
  margin-top: 4px;
  opacity: 0.7;
}

.radio-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.radio-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  cursor: pointer;
}

.radio-item input[type="radio"] {
  accent-color: var(--accent);
}
</style>
