import { defineStore } from "pinia";
import { ref, watch } from "vue";
import { load } from "@tauri-apps/plugin-store";

const STORE_FILE = "settings.json";

export const useSettingsStore = defineStore("settings", () => {
  const apiKey = ref("");
  const apiProvider = ref<"openai" | "azure">("openai");
  const apiBaseUrl = ref("https://api.openai.com/v1");
  const azureApiVersion = ref("2024-02-01");
  const whisperModel = ref("whisper-1");
  const chatModel = ref("gpt-4o");
  const vadThreshold = ref(0.02);
  const silenceDuration = ref(1500);
  const floatingOpacity = ref(0.85);
  const language = ref("auto");

  // 加载持久化设置
  async function loadSettings() {
    try {
      const store = await load(STORE_FILE);
      const get = async <T>(key: string, fallback: T): Promise<T> => {
        const v = await store.get<T>(key);
        return v !== undefined && v !== null ? v : fallback;
      };
      apiKey.value = await get("apiKey", "");
      apiProvider.value = await get("apiProvider", "openai");
      apiBaseUrl.value = await get("apiBaseUrl", "https://api.openai.com/v1");
      azureApiVersion.value = await get("azureApiVersion", "2024-02-01");
      whisperModel.value = await get("whisperModel", "whisper-1");
      chatModel.value = await get("chatModel", "gpt-4o");
      vadThreshold.value = await get("vadThreshold", 0.02);
      silenceDuration.value = await get("silenceDuration", 1500);
      floatingOpacity.value = await get("floatingOpacity", 0.85);
      language.value = await get("language", "auto");
    } catch (e) {
      console.warn("loadSettings failed:", e);
    }
  }

  // 任意字段变化就自动保存
  async function saveSettings() {
    try {
      const store = await load(STORE_FILE);
      await store.set("apiKey", apiKey.value);
      await store.set("apiProvider", apiProvider.value);
      await store.set("apiBaseUrl", apiBaseUrl.value);
      await store.set("azureApiVersion", azureApiVersion.value);
      await store.set("whisperModel", whisperModel.value);
      await store.set("chatModel", chatModel.value);
      await store.set("vadThreshold", vadThreshold.value);
      await store.set("silenceDuration", silenceDuration.value);
      await store.set("floatingOpacity", floatingOpacity.value);
      await store.set("language", language.value);
      await store.save();
    } catch (e) {
      console.warn("saveSettings failed:", e);
    }
  }

  // 监听所有字段，变化后 500ms 防抖保存
  let saveTimer: ReturnType<typeof setTimeout> | null = null;
  function scheduleSave() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(saveSettings, 500);
  }
  watch([apiKey, apiProvider, apiBaseUrl, azureApiVersion, whisperModel,
    chatModel, vadThreshold, silenceDuration, floatingOpacity, language], scheduleSave);

  function setApiKey(key: string) { apiKey.value = key; }
  function setApiBaseUrl(url: string) { apiBaseUrl.value = url; }

  return {
    apiKey, apiProvider, apiBaseUrl, azureApiVersion,
    whisperModel, chatModel, vadThreshold, silenceDuration,
    floatingOpacity, language,
    setApiKey, setApiBaseUrl, loadSettings,
  };
});
