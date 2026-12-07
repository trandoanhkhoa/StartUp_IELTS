import { classWorkApi } from "@/api/classWorkApi.js";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "@/api/AuthContext.jsx";
import { studentPracticeApi } from "@/api/user_api/studentPracticeApi.js";

export default function useSavedPracticeResult() {
  const [params] = useSearchParams();
  const id = params.get("attempt");
  const classroom = params.get("classroom");
  const { profile, loading } = useAuth();
  const userId = profile?.id;
  const [request, setRequest] = useState(null);

  useEffect(() => {
    if (!id || !userId) return;
    const controller = new AbortController();
    const result = classroom ? classWorkApi.result(classroom, id, controller.signal)
      : studentPracticeApi.attempt(id, controller.signal);
    result.then(({ data }) => {
      if (!controller.signal.aborted) setRequest({ id, userId, classroom, result: data });
    }).catch(() => {
      if (!controller.signal.aborted) setRequest({ id, userId, classroom, error: true });
    });
    return () => controller.abort();
  }, [classroom, id, userId]);

  if (!id) return { requested: false };
  if (loading || (userId && (request?.id !== id || request?.userId !== userId || request?.classroom !== classroom))) {
    return { requested: true, loading: true };
  }
  if (!userId) return { requested: true, error: true };
  return { ...request, requested: true };
}
