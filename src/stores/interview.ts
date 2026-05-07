import { defineStore } from "pinia";
import { ref } from "vue";
import { load } from "@tauri-apps/plugin-store";

const STORE_FILE = "interview.json";

export interface ChatMessage {
  id: string;
  role: "interviewer" | "user" | "assistant";
  content: string;
  timestamp: number;
  streaming?: boolean;
}

export const useInterviewStore = defineStore("interview", () => {
  const isInterviewing = ref(false);
  const resumeText = ref("");
  const resumeFileName = ref("");
  const messages = ref<ChatMessage[]>([]);
  const isCapturing = ref(false);
  const captureSource = ref<"microphone" | "system" | "both">("system");

  function addMessage(msg: Omit<ChatMessage, "id" | "timestamp">) {
    const message: ChatMessage = {
      ...msg,
      id: crypto.randomUUID(),
      timestamp: Date.now(),
    };
    messages.value.push(message);
    return message.id;
  }

  function updateMessage(id: string, content: string, streaming = false) {
    const msg = messages.value.find((m) => m.id === id);
    if (msg) {
      msg.content = content;
      msg.streaming = streaming;
    }
  }

  function startInterview() {
    isInterviewing.value = true;
    messages.value = [];
  }

  function stopInterview() {
    isInterviewing.value = false;
    isCapturing.value = false;
  }

  async function setResume(text: string, fileName: string) {
    resumeText.value = text;
    resumeFileName.value = fileName;
    try {
      const store = await load(STORE_FILE);
      await store.set("resumeText", text);
      await store.set("resumeFileName", fileName);
      await store.save();
    } catch (e) {
      console.warn("setResume save failed:", e);
    }
  }

  async function loadInterview() {
    try {
      const store = await load(STORE_FILE);
      const text = await store.get<string>("resumeText");
      const fileName = await store.get<string>("resumeFileName");
      const source = await store.get<"microphone" | "system" | "both">("captureSource");
      if (text) resumeText.value = text;
      if (fileName) resumeFileName.value = fileName;
      if (source) captureSource.value = source;
    } catch (e) {
      console.warn("loadInterview failed:", e);
    }
  }

  async function saveCaptureSource(source: "microphone" | "system" | "both") {
    captureSource.value = source;
    try {
      const store = await load(STORE_FILE);
      await store.set("captureSource", source);
      await store.save();
    } catch (e) {
      console.warn("saveCaptureSource failed:", e);
    }
  }

  function clearMessages() {
    messages.value = [];
  }

  return {
    isInterviewing,
    resumeText,
    resumeFileName,
    messages,
    isCapturing,
    captureSource,
    addMessage,
    updateMessage,
    startInterview,
    stopInterview,
    setResume,
    loadInterview,
    saveCaptureSource,
    clearMessages,
  };
});
