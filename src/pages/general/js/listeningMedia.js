import axiosClient from "@/api/axiosClient.jsx";

export function resolveListeningAudio(source) {
  if (!source?.trim()) return undefined;

  const apiBase = new URL(axiosClient.defaults.baseURL, window.location.origin);
  const url = new URL(source.trim(), apiBase.origin);
  const legacyPath = url.pathname.match(/^\/listening\/audio-listening-tests\/([\w-]+)(?:\.mp3)?$/i);
  if (legacyPath) {
    return new URL(`/listening/audio-listening-tests/${legacyPath[1]}.mp3`, apiBase.origin).href;
  }
  return /^https?:$/.test(url.protocol) ? url.href : undefined;
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return "00:00";

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);

  return `${String(minutes).padStart(2, "0")}:${String(
    remainingSeconds,
  ).padStart(2, "0")}`;
}

