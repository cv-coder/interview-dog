import { defineStore } from "pinia";
import { ref } from "vue";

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

  function setResume(text: string, fileName: string) {
    resumeText.value = text;
    resumeFileName.value = fileName;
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
    clearMessages,
  };
});
