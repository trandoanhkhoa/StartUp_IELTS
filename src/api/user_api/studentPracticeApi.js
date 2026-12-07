import api from "@/api/axiosClient.jsx";

export const studentPracticeApi = {
  progress: (signal) => api.get("/student/progress", { signal }),
  history: (signal) => api.get("/student/history", { signal }),
  async exerciseAttempts(kind, exerciseId, section, signal) {
    try {
      const { data: items } = await api.get("/student/exercise-attempts", {
        params: { kind, exerciseId, section }, signal,
      });
      return { items };
    } catch (error) {
      if (error.response?.status !== 404) throw error;

      const { data: history } = await studentPracticeApi.history(signal);
      const items = history.filter((item) =>
        item.kind === kind && item.exerciseId === exerciseId && item.section === section,
      );
      return { items, limited: history.length >= 100 };
    }
  },
  attempt: (id, signal) => api.get(`/student/attempts/${id}`, { signal }),
  saveAttempt: (id, attempt) => api.put(`/student/attempts/${id}`, attempt),
  vocabulary: (signal) => api.get("/student/vocabulary", { signal }),
  saveWord: (word) => api.post("/student/vocabulary", word),
  updateWord: (id, word) => api.put(`/student/vocabulary/${id}`, word),
  deleteWord: (id) => api.delete(`/student/vocabulary/${id}`),
};

export function practiceReviewPath({ kind, exerciseId, section }) {
  if (kind === "reading") {
    return `/reading-test/${exerciseId}/review${section ? `?part=${section}` : ""}`;
  }
  if (kind === "dictation") return `/dictationdetail/${exerciseId}`;
  const route = kind === "listening-full" ? "listening-full-test" : "listening-test";
  return `/${route}/${exerciseId}/review`;
}

export function practiceAttemptPath(exercise, attemptId) {
  const path = practiceReviewPath(exercise);
  if (!attemptId || exercise.kind === "dictation") return path;
  return `${path}${path.includes("?") ? "&" : "?"}attempt=${encodeURIComponent(attemptId)}`;
}
