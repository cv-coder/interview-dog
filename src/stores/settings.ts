import { defineStore } from "pinia";
import { ref } from "vue";

export const useSettingsStore = defineStore("settings", () => {
  const apiKey = ref("");
  const apiBaseUrl = ref("https://api.openai.com/v1");
  const whisperModel = ref("whisper-1");
  const chatModel = ref("gpt-4o");
  const vadThreshold = ref(0.02);
  const silenceDuration = ref(1500); // ms
  const floatingOpacity = ref(0.85);
  const language = ref("auto");

  function setApiKey(key: string) {
    apiKey.value = key;
  }

  function setApiBaseUrl(url: string) {
    apiBaseUrl.value = url;
  }

  return {
    apiKey,
    apiBaseUrl,
    whisperModel,
    chatModel,
    vadThreshold,
    silenceDuration,
    floatingOpacity,
    language,
    setApiKey,
    setApiBaseUrl,
  };
});
