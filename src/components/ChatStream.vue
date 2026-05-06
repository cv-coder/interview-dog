<script setup lang="ts">
import { computed } from "vue";
import { marked } from "marked";
import type { ChatMessage } from "../stores/interview";

const props = defineProps<{
  messages: ChatMessage[];
}>();

function renderMarkdown(content: string): string {
  return marked.parse(content, { async: false }) as string;
}

function getRoleLabel(role: string): string {
  switch (role) {
    case "interviewer":
      return "面试官";
    case "user":
      return "我";
    case "assistant":
      return "AI助手";
    default:
      return role;
  }
}

function getRoleClass(role: string): string {
  return `msg-${role}`;
}
</script>

<template>
  <div class="chat-stream">
    <div
      v-for="msg in messages"
      :key="msg.id"
      :class="['message', getRoleClass(msg.role)]"
    >
      <div class="msg-header">
        <span class="msg-role">{{ getRoleLabel(msg.role) }}</span>
        <span class="msg-time">
          {{ new Date(msg.timestamp).toLocaleTimeString() }}
        </span>
      </div>
      <div
        v-if="msg.role === 'assistant'"
        class="msg-content markdown"
        v-html="renderMarkdown(msg.content || '...')"
      ></div>
      <div v-else class="msg-content">{{ msg.content }}</div>
      <div v-if="msg.streaming" class="streaming-indicator">
        <span class="dot-anim"></span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.chat-stream {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.message {
  padding: 10px 14px;
  border-radius: 10px;
  font-size: 13px;
  line-height: 1.6;
}

.msg-interviewer {
  background: rgba(233, 69, 96, 0.12);
  border-left: 3px solid var(--accent);
}

.msg-user {
  background: rgba(76, 175, 80, 0.1);
  border-left: 3px solid var(--success);
}

.msg-assistant {
  background: rgba(83, 52, 131, 0.2);
  border-left: 3px solid var(--accent-soft);
}

.msg-header {
  display: flex;
  justify-content: space-between;
  margin-bottom: 6px;
}

.msg-role {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  opacity: 0.7;
}

.msg-time {
  font-size: 10px;
  opacity: 0.4;
}

.msg-content {
  word-break: break-word;
}

.markdown :deep(p) {
  margin-bottom: 8px;
}

.markdown :deep(code) {
  background: rgba(255, 255, 255, 0.08);
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 12px;
}

.markdown :deep(pre) {
  background: rgba(0, 0, 0, 0.4);
  padding: 10px;
  border-radius: 6px;
  overflow-x: auto;
  margin: 8px 0;
}

.markdown :deep(ul),
.markdown :deep(ol) {
  padding-left: 18px;
  margin-bottom: 8px;
}

.streaming-indicator {
  margin-top: 4px;
}

.dot-anim {
  display: inline-block;
  width: 6px;
  height: 6px;
  background: var(--accent);
  border-radius: 50%;
  animation: dotPulse 1s infinite;
}

@keyframes dotPulse {
  0%, 100% { transform: scale(1); opacity: 1; }
  50% { transform: scale(1.5); opacity: 0.5; }
}
</style>
