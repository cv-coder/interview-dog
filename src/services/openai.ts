import { useSettingsStore } from "../stores/settings";
import { useInterviewStore } from "../stores/interview";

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

  const response = await fetch(
    `${settings.apiBaseUrl}/audio/transcriptions`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${settings.apiKey}`,
      },
      body: formData,
    }
  );

  if (!response.ok) {
    throw new Error(`Whisper API error: ${response.status}`);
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

  const response = await fetch(`${settings.apiBaseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${settings.apiKey}`,
    },
    body: JSON.stringify({
      model: settings.chatModel,
      stream: true,
      messages: [
        { role: "system", content: systemPrompt },
        ...contextMessages,
        { role: "user", content: `面试官的问题：${question}\n\n请根据我的简历给出专业、简洁的回答。` },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`Chat API error: ${response.status}`);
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
        const content = parsed.choices?.[0]?.delta?.content;
        if (content) yield content;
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
