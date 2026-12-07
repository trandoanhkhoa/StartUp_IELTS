import { useSearchParams } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { Alert, Button, Chip, Snackbar } from "@mui/material";
import { useAuth } from "@/api/AuthContext.jsx";
import { studentPracticeApi } from "@/api/user_api/studentPracticeApi.js";

const progressKey = (kind, id, section) => `${kind}:${id}:${section}`;

export function usePracticeProgress() {
  const { profile, isStudent, isAdmin } = useAuth();
  const userId = isStudent || isAdmin ? profile?.id : null;
  const [progress, setProgress] = useState(null);

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    studentPracticeApi.progress(controller.signal).then(({ data }) => {
      if (!controller.signal.aborted) {
        setProgress({ userId, entries: new Map(data.map((item) => [
          progressKey(item.kind, item.exerciseId, item.section), item.status,
        ])) });
      }
    }).catch(() => {});
    return () => controller.abort();
  }, [userId]);

  return (kind, id, section = 0) => progress?.userId === userId
    ? progress?.entries.get(progressKey(kind, id, section)) ?? "notStarted"
    : undefined;
}

export function PracticeStatus({ status }) {
  if (status === "completed") return <Chip size="small" color="success" label="✓ Done" />;
  if (status === "inProgress") return <Chip size="small" variant="outlined" label="Đang làm" />;
  if (status === "notStarted") return <Chip size="small" variant="outlined" label="Chưa bắt đầu" />;
  return null;
}

export function usePracticeAttempt(kind, exerciseId, section, started) {
  const { profile, isStudent, isAdmin } = useAuth();
  const userId = isStudent || isAdmin ? profile?.id : null;
  const [params] = useSearchParams();
  const assignmentId = params.get("assignment");
  const recipientId = params.get("recipient");
  const courseId = params.get("course");
  const courseItemId = params.get("courseItem");
  const assigned = Boolean(assignmentId || recipientId);
  const courseExercise = Boolean(courseId || courseItemId);
  const validContext = courseExercise
    ? Boolean(courseId && courseItemId && !assigned)
    : !assigned || Boolean(assignmentId && recipientId);
  const attempt = useRef(null);
  const submission = useRef(null);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    if (!userId || !exerciseId || !started || !validContext) return;
    if (attempt.current?.userId === userId && attempt.current.kind === kind &&
        attempt.current.exerciseId === exerciseId && attempt.current.section === section && attempt.current.assignmentId === assignmentId &&
        attempt.current.recipientId === recipientId && attempt.current.courseId === courseId &&
        attempt.current.courseItemId === courseItemId) return;
    const record = { userId, kind, exerciseId, section, assignmentId, recipientId, courseId, courseItemId, id: recipientId ?? crypto.randomUUID() };
    attempt.current = record;
    submission.current = null;
    studentPracticeApi.saveAttempt(record.id, { kind, exerciseId, section, assignmentId, courseId, courseItemId }).catch(() => {
      if (attempt.current === record && !submission.current) {
        setNotice({ text: "Chưa ghi nhận lúc bắt đầu. Bạn vẫn có thể lưu khi nộp bài." });
      }
    });
  }, [userId, kind, exerciseId, section, started, validContext, assignmentId, recipientId, courseId, courseItemId]);

  async function complete(result, onSaved) {
    if (!validContext || ((assigned || courseExercise) && !userId)) {
      setNotice({ text: "Hãy đăng nhập và mở bài từ danh sách bài được giao." });
      return;
    }
    if (!userId) {
      onSaved?.();
      return;
    }
    const previous = attempt.current;
    const record = previous?.userId === userId && previous.kind === kind &&
      previous.exerciseId === exerciseId && previous.section === section &&
      previous.assignmentId === assignmentId && previous.recipientId === recipientId &&
      previous.courseId === courseId && previous.courseItemId === courseItemId
      ? previous : { userId, kind, exerciseId, section, assignmentId, recipientId, courseId, courseItemId, id: recipientId ?? crypto.randomUUID() };
    attempt.current = record;
    if (submission.current?.id === record.id) return;
    submission.current = record;
    setNotice(null);

    try {
      await studentPracticeApi.saveAttempt(record.id, { kind, exerciseId, section, assignmentId, courseId, courseItemId, result });
      if (attempt.current !== record) return;
      if (onSaved) onSaved(record.id);
      else setNotice({ text: "Đã lưu kết quả bài luyện.", saved: true });
    } catch {
      if (attempt.current === record) {
        submission.current = null;
        setNotice({ text: "Chưa lưu được kết quả. Hãy thử lại.", retry: () => complete(result, onSaved) });
      }
    }
  }

  return { complete, notice, closeNotice: () => setNotice(null) };
}

export function PracticeNotice({ notice, closeNotice }) {
  return (
    <Snackbar open={Boolean(notice)} onClose={closeNotice}>
      <Alert severity={notice?.saved ? "success" : "info"} onClose={notice?.retry ? undefined : closeNotice}
        action={notice?.retry && <Button size="small" onClick={notice.retry}>Thử lại</Button>}>
        {notice?.text}
      </Alert>
    </Snackbar>
  );
}
