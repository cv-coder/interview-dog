import { useSettingsStore } from "../stores/settings";
import { useInterviewStore } from "../stores/interview";

function buildRequest(settings: ReturnType<typeof useSettingsStore>, path: string, deploymentKey: string) {
  if (settings.apiProvider === "azure") {
    // Azure: 用户自己输入完整 URL，代码只追加 api-version
    const base = settings.apiBaseUrl.replace(/\/$/, "");
    const sep = base.includes("?") ? "&" : "?";
    const url = `${base}${sep}api-version=${settings.azureApiVersion}`;
    const headers: Record<string, string> = { "api-key": settings.apiKey };
    return { url, headers };
  } else {
    const base = settings.apiBaseUrl.replace(/\/$/, "");
    const url = `${base}/${path}`;
    const headers: Record<string, string> = { Authorization: `Bearer ${settings.apiKey}` };
    return { url, headers };
  }
}

export async function transcribeAudio(
  audioBlob: Blob
): Promise<string> {
  const settings = useSettingsStore();
  const formData = new FormData();
  formData.append("file", audioBlob, "audio.wav");
  formData.append("model", settings.whisperModel);
  if (settings.language !== "auto") {
    formData.append("language", settings.language);
  }

  const { url, headers } = buildRequest(settings, "audio/transcriptions", "whisper");
  const response = await fetch(url, {
    method: "POST",
    headers,
    body: formData,
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Whisper API error: ${response.status}\nURL: ${url}\n${body}`);
  }

  const data = await response.json();
  return data.text;
}

export async function* streamChatCompletion(
  question: string
): AsyncGenerator<string> {
  const settings = useSettingsStore();
  const interview = useInterviewStore();

  const systemPrompt = buildSystemPrompt(interview.resumeText);
  const contextMessages = buildContextMessages(interview.messages);

  const { url, headers } = buildRequest(settings, "chat/completions", "chat");
  const isResponsesApi = url.includes("/responses");
  const body = isResponsesApi
    ? {
        model: settings.chatModel,
        stream: true,
        input: [
          { role: "system", content: systemPrompt },
          ...contextMessages,
          { role: "user", content: `面试官的问题：${question}\n\n请根据我的简历给出专业、简洁的回答。` },
        ],
      }
    : {
        model: settings.chatModel,
        stream: true,
        messages: [
          { role: "system", content: systemPrompt },
          ...contextMessages,
          { role: "user", content: `面试官的问题：${question}\n\n请根据我的简历给出专业、简洁的回答。` },
        ],
      };

  const response = await fetch(url, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Chat API error: ${response.status}\nURL: ${url}\n${body}`);
  }

  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || !trimmed.startsWith("data: ")) continue;
      const data = trimmed.slice(6);
      if (data === "[DONE]") return;

      try {
        const parsed = JSON.parse(data);
        // Responses API: {"type":"response.output_text.delta","delta":"text"}
        if (parsed.type === "response.output_text.delta" && typeof parsed.delta === "string") {
          yield parsed.delta;
          continue;
        }
        if (parsed.type === "response.completed") return;
        // Chat Completions API
        const chatContent = parsed.choices?.[0]?.delta?.content;
        if (chatContent) yield chatContent;
      } catch {
        // skip malformed JSON
      }
    }
  }
}

function buildSystemPrompt(resumeText: string): string {
  return `你是一个AI面试助手。你的任务是帮助候选人回答面试官的问题。

## 角色设定
- 你站在候选人的角度回答问题
- 回答要专业、简洁、有条理
- 结合候选人的简历信息来个性化回答
- 如果是技术问题，给出准确的技术回答
- 如果是行为面试问题，用STAR方法组织回答
- 回答控制在3-5句话，除非问题需要详细展开

## 候选人简历信息
${resumeText || "（简历未上传）"}`;
}

function buildContextMessages(
  messages: Array<{ role: string; content: string }>
) {
  // Take last 10 messages for context
  const recent = messages.slice(-10);
  return recent.map((m) => ({
    role: m.role === "interviewer" ? "user" : m.role === "assistant" ? "assistant" : "user",
    content:
      m.role === "interviewer"
        ? `[面试官提问] ${m.content}`
        : m.role === "user"
        ? `[候选人说] ${m.content}`
        : m.content,
  }));
}
