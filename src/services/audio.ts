import { listen } from "@tauri-apps/api/event";
import { invoke } from "@tauri-apps/api/core";

export interface AudioSegment {
  source: "microphone" | "system";
  data: string; // base64 encoded WAV
  duration_ms: number;
}

export async function startCapture(source: "microphone" | "system" | "both") {
  await invoke("start_audio_capture", { source });
}

export async function stopCapture() {
  await invoke("stop_audio_capture");
}

export function onAudioSegment(
  callback: (segment: AudioSegment) => void
): () => void {
  let unlisten: (() => void) | null = null;

  listen<AudioSegment>("audio-segment", (event) => {
    callback(event.payload);
  }).then((fn) => {
    unlisten = fn;
  });

  return () => {
    unlisten?.();
  };
}

export function base64ToBlob(base64: string, mimeType = "audio/wav"): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}
