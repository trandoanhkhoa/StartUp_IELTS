import { useEffect, useState } from "react";
import { studentPracticeApi } from "@/api/user_api/studentPracticeApi.js";

export function useSavedVocabulary() {
  const [words, setWords] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    studentPracticeApi.vocabulary(controller.signal).then(({ data }) => {
      if (!controller.signal.aborted) setWords(data);
    }).catch(() => {
      if (!controller.signal.aborted) setLoadError(true);
    });
    return () => controller.abort();
  }, [attempt]);

  function reload() {
    setLoadError(false);
    setAttempt((value) => value + 1);
  }

  async function update(word) {
    if (busy) return false;
    const updated = { ...word, term: word.term.trim(), meaning: word.meaning?.trim() ?? "" };
    setBusy(true);
    setError("");
    try {
      await studentPracticeApi.updateWord(word.id, {
        term: updated.term,
        meaning: updated.meaning,
        mastered: updated.mastered,
      });
      setWords((items) => items.map((item) => item.id === word.id ? updated : item));
      return true;
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Chưa cập nhật được từ vựng.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function remove(word) {
    if (busy || !window.confirm("Xóa từ “" + word.term + "” khỏi danh sách?")) return false;
    setBusy(true);
    setError("");
    try {
      await studentPracticeApi.deleteWord(word.id);
      setWords((items) => items.filter((item) => item.id !== word.id));
      return true;
    } catch {
      setError("Chưa xóa được từ vựng.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  return { words, loadError, busy, error, reload, update, remove, clearError: () => setError("") };
}
