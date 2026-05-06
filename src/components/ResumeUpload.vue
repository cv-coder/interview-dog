<script setup lang="ts">
import { ref } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { useInterviewStore } from "../stores/interview";

const interview = useInterviewStore();
const isDragging = ref(false);
const isLoading = ref(false);
const error = ref("");

async function handleFileSelect() {
  try {
    const selected = await open({
      multiple: false,
      filters: [
        {
          name: "简历文件",
          extensions: ["pdf", "docx", "txt", "md"],
        },
      ],
    });
    if (selected) {
      await parseResume(selected as string);
    }
  } catch (err) {
    error.value = "文件选择失败";
  }
}

async function parseResume(filePath: string) {
  isLoading.value = true;
  error.value = "";
  try {
    const text = await invoke<string>("parse_resume", { filePath });
    const fileName = filePath.split(/[/\\]/).pop() || "resume";
    interview.setResume(text, fileName);
  } catch (err: any) {
    error.value = `解析失败: ${err}`;
  } finally {
    isLoading.value = false;
  }
}

function handleDragOver(e: DragEvent) {
  e.preventDefault();
  isDragging.value = true;
}

function handleDragLeave() {
  isDragging.value = false;
}

async function handleDrop(e: DragEvent) {
  e.preventDefault();
  isDragging.value = false;
  // Tauri handles file drop differently - use dialog instead
  await handleFileSelect();
}

function clearResume() {
  interview.setResume("", "");
}
</script>

<template>
  <div class="resume-upload">
    <div
      v-if="!interview.resumeText"
      class="upload-zone"
      :class="{ dragging: isDragging }"
      @dragover="handleDragOver"
      @dragleave="handleDragLeave"
      @drop="handleDrop"
      @click="handleFileSelect"
    >
      <div class="upload-icon">📎</div>
      <p class="upload-title">点击选择或拖拽简历文件</p>
      <p class="upload-hint">支持 PDF、Word(.docx)、纯文本(.txt/.md)</p>
      <div v-if="isLoading" class="loading">解析中...</div>
    </div>

    <div v-else class="resume-preview">
      <div class="preview-header">
        <div class="file-info">
          <span class="file-icon">📄</span>
          <span class="file-name">{{ interview.resumeFileName }}</span>
        </div>
        <div class="preview-actions">
          <button class="btn-replace" @click="handleFileSelect">更换</button>
          <button class="btn-clear" @click="clearResume">清除</button>
        </div>
      </div>
      <div class="preview-content">
        <pre>{{ interview.resumeText }}</pre>
      </div>
      <div class="preview-stats">
        {{ interview.resumeText.length }} 字符
      </div>
    </div>

    <p v-if="error" class="error">{{ error }}</p>
  </div>
</template>

<style scoped>
.resume-upload {
  height: 100%;
}

.upload-zone {
  border: 2px dashed rgba(255, 255, 255, 0.15);
  border-radius: var(--border-radius);
  padding: 60px 40px;
  text-align: center;
  cursor: pointer;
  transition: all 0.3s;
}

.upload-zone:hover,
.upload-zone.dragging {
  border-color: var(--accent);
  background: rgba(233, 69, 96, 0.05);
}

.upload-icon {
  font-size: 48px;
  margin-bottom: 16px;
}

.upload-title {
  font-size: 16px;
  margin-bottom: 8px;
}

.upload-hint {
  color: var(--text-secondary);
  font-size: 13px;
}

.loading {
  margin-top: 16px;
  color: var(--accent);
}

.resume-preview {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.preview-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 12px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.file-info {
  display: flex;
  align-items: center;
  gap: 8px;
}

.file-icon {
  font-size: 20px;
}

.file-name {
  font-size: 14px;
  font-weight: 500;
}

.preview-actions {
  display: flex;
  gap: 8px;
}

.btn-replace,
.btn-clear {
  padding: 6px 12px;
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 6px;
  background: none;
  color: var(--text-secondary);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-replace:hover {
  border-color: var(--accent);
  color: var(--accent);
}

.btn-clear:hover {
  border-color: #f44336;
  color: #f44336;
}

.preview-content {
  flex: 1;
  overflow-y: auto;
  margin-top: 12px;
  padding: 16px;
  background: rgba(0, 0, 0, 0.3);
  border-radius: 8px;
}

.preview-content pre {
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-secondary);
  font-family: inherit;
}

.preview-stats {
  margin-top: 8px;
  font-size: 11px;
  color: var(--text-secondary);
  text-align: right;
}

.error {
  margin-top: 12px;
  color: #f44336;
  font-size: 13px;
}
</style>
