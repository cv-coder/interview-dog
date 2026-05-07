<script setup lang="ts">
import { ref, onMounted, onUnmounted, nextTick, watch } from "vue";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { useInterviewStore } from "../stores/interview";
import { useSettingsStore } from "../stores/settings";
import {
  startCapture,
  stopCapture,
  onAudioSegment,
  base64ToBlob,
} from "../services/audio";
import { transcribeAudio, streamChatCompletion } from "../services/openai";
import ChatStream from "../components/ChatStream.vue";

const interview = useInterviewStore();
const settings = useSettingsStore();
const inputText = ref("");
const chatContainer = ref<HTMLElement>();
const isProcessing = ref(false);
const captureStatus = ref("");
let unlistenAudio: (() => void) | null = null;

onMounted(async () => {
  // 先加载持久化数据，确保 captureSource 和简历已就绪
  await Promise.all([
    interview.loadInterview(),
    settings.loadSettings(),
  ]);
  captureStatus.value = `启动捕获: ${interview.captureSource}`;
  unlistenAudio = onAudioSegment(handleAudioSegment);
  // 监听 Rust 层捕获错误
  listen<string>("audio-capture-error", (e) => {
    captureStatus.value = `捕获错误: ${e.payload}`;
  });
  try {
    await startCapture(interview.captureSource);
    interview.isCapturing = true;
    captureStatus.value = `捕获中 (${interview.captureSource})`;
  } catch (e: any) {
    captureStatus.value = `捕获失败: ${e?.message ?? e}`;
  }
});

onUnmounted(async () => {
  unlistenAudio?.();
  await stopCapture();
  interview.isCapturing = false;
});

watch(
  () => interview.messages.length,
  () => {
    nextTick(() => {
      if (chatContainer.value) {
        chatContainer.value.scrollTop = chatContainer.value.scrollHeight;
      }
    });
  }
);

async function handleAudioSegment(segment: { source: string; data: string; duration_ms: number }) {
  if (isProcessing.value) return;

  try {
    const blob = base64ToBlob(segment.data);
    const text = await transcribeAudio(blob);
    if (!text || text.trim().length < 2) return;

    if (segment.source === "system") {
      // Interviewer question
      interview.addMessage({ role: "interviewer", content: text });
      await generateAnswer(text);
    } else {
      // User speaking — 测试模式：也当作面试官提问
      interview.addMessage({ role: "interviewer", content: text });
      await generateAnswer(text);
    }
  } catch (err) {
    console.error("Transcription error:", err);
  }
}

async function generateAnswer(question: string) {
  isProcessing.value = true;
  const msgId = interview.addMessage({
    role: "assistant",
    content: "",
    streaming: true,
  });

  try {
    let fullContent = "";
    for await (const chunk of streamChatCompletion(question)) {
      fullContent += chunk;
      interview.updateMessage(msgId, fullContent, true);
    }
    interview.updateMessage(msgId, fullContent, false);
  } catch (err: any) {
    const msg = err?.message ?? String(err);
    interview.updateMessage(msgId, `⚠️ 错误：${msg}`, false);
  } finally {
    isProcessing.value = false;
  }
}

async function handleManualInput() {
  const text = inputText.value.trim();
  if (!text) return;
  inputText.value = "";
  interview.addMessage({ role: "interviewer", content: text });
  await generateAnswer(text);
}

async function handleClose() {
  await stopCapture();
  interview.stopInterview();
  const win = getCurrentWebviewWindow();
  await win.close();
}

// Dragging support
let isDragging = false;
let dragStartX = 0;
let dragStartY = 0;

function startDrag(e: MouseEvent) {
  isDragging = true;
  dragStartX = e.clientX;
  dragStartY = e.clientY;
  document.addEventListener("mousemove", onDrag);
  document.addEventListener("mouseup", stopDrag);
}

async function onDrag(e: MouseEvent) {
  if (!isDragging) return;
  const win = getCurrentWebviewWindow();
  const dx = e.clientX - dragStartX;
  const dy = e.clientY - dragStartY;
  const pos = await win.outerPosition();
  await win.setPosition(
    new (await import("@tauri-apps/api/dpi")).PhysicalPosition(
      pos.x + dx,
      pos.y + dy
    )
  );
}

function stopDrag() {
  isDragging = false;
  document.removeEventListener("mousemove", onDrag);
  document.removeEventListener("mouseup", stopDrag);
}
</script>

<template>
  <div class="floating-window" :style="{ opacity: settings.floatingOpacity }">
    <!-- Title bar (draggable) -->
    <div class="title-bar" @mousedown="startDrag">
      <div class="status-indicators">
        <span class="dot" :class="{ active: interview.isCapturing }"></span>
        <span class="status-text">
          {{ interview.isCapturing ? "监听中" : "已暂停" }}
        </span>
        <span v-if="isProcessing" class="processing">思考中...</span>
        <span v-if="captureStatus" class="capture-status">{{ captureStatus }}</span>
      </div>
      <div class="window-controls">
        <button class="ctrl-btn" @click="handleClose">✕</button>
      </div>
    </div>

    <!-- Chat messages -->
    <div class="chat-container" ref="chatContainer">
      <ChatStream :messages="interview.messages" />
      <div v-if="interview.messages.length === 0" class="empty-state">
        <p>🎙️ 正在监听面试对话...</p>
        <p class="hint">检测到面试官提问时将自动生成回答</p>
      </div>
    </div>

    <!-- Input area -->
    <div class="input-area">
      <input
        v-model="inputText"
        placeholder="手动输入问题..."
        @keyup.enter="handleManualInput"
      />
      <button class="send-btn" @click="handleManualInput" :disabled="!inputText.trim()">
        ➤
      </button>
    </div>
  </div>
</template>

<style scoped>
.floating-window {
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: rgba(15, 15, 30, 0.92);
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  overflow: hidden;
  backdrop-filter: blur(20px);
}

.title-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 14px;
  cursor: move;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  flex-shrink: 0;
}

.status-indicators {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #666;
  transition: background 0.3s;
}

.dot.active {
  background: #4caf50;
  box-shadow: 0 0 6px #4caf50;
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}

.status-text {
  color: var(--text-secondary);
}

.processing {
  color: var(--accent);
  animation: blink 1s infinite;
}

@keyframes blink {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}

.window-controls {
  display: flex;
  gap: 6px;
}

.ctrl-btn {
  width: 24px;
  height: 24px;
  border: none;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.08);
  color: var(--text-secondary);
  font-size: 12px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
}

.ctrl-btn:hover {
  background: var(--accent);
  color: white;
}

.chat-container {
  flex: 1;
  overflow-y: auto;
  padding: 12px;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: var(--text-secondary);
  text-align: center;
  gap: 8px;
}

.empty-state p:first-child {
  font-size: 16px;
}

.hint {
  font-size: 12px;
  opacity: 0.6;
}

.input-area {
  display: flex;
  gap: 8px;
  padding: 10px 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  flex-shrink: 0;
}

.input-area input {
  flex: 1;
  padding: 8px 12px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  color: var(--text-primary);
  font-size: 13px;
  outline: none;
  transition: border-color 0.2s;
}

.input-area input:focus {
  border-color: var(--accent);
}

.send-btn {
  width: 36px;
  height: 36px;
  border: none;
  border-radius: 8px;
  background: var(--accent);
  color: white;
  font-size: 16px;
  cursor: pointer;
  transition: all 0.2s;
}

.send-btn:hover:not(:disabled) {
  background: #d63851;
}

.send-btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}
</style>
