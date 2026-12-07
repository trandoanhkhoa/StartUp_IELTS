import userApi from "@/api/user_api/userApi.jsx";
import { getFullListeningTests } from "../general/js/listeningFullTests.js";

export const kinds = {
  reading: "Reading",
  listening: "Listening từng part",
  "listening-full": "Listening trọn bộ",
  dictation: "Dictation",
};

export async function loadExercises(kind, signal) {
  if (kind === "reading") {
    const { data } = await userApi.getReadingTests(signal);
    return { data: data.flatMap((item) => [
      ...(item.parts.length === 3 ? [{ id: item.id, section: 0, label: `${item.title} · Trọn bộ` }] : []),
      ...item.parts.map((part) => ({ id: item.id, section: part.section, label: `${item.title} · ${part.title}` })),
    ]) };
  }
  if (kind === "dictation") {
    const { data } = await userApi.getallDictations(signal);
    return { data: data.filter((item) => item.totalQuestion > 0).map((item) => ({
      id: item.listeningId, section: 0, label: `${item.bookName || "Dictation"} · ${item.lessonName}`,
    })) };
  }
  if (kind === "listening-full") {
    const data = await getFullListeningTests(signal);
    return { data: data.map((item) => ({ id: item.id, section: 0, label: `${item.source || "Listening"} · ${item.title}` })) };
  }
  const { data } = await userApi.getListeningAllParts(signal);
  return { data: data.filter((item) => item.questionCount > 0).map((item) => ({
    id: item.id, section: 0, label: `${item.testTitle} · Part ${item.section} · ${item.title || "Listening"}`,
  })) };
}

