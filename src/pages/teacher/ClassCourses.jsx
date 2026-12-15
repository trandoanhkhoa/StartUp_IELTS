import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import {
  Accordion, AccordionDetails, AccordionSummary, Alert, Button, Chip, Stack, Typography,
} from "@mui/material";
import ExpandMoreRounded from "@mui/icons-material/ExpandMoreRounded";
import { courseApi } from "@/api/courseApi.js";
import ProgressSummary from "./ProgressSummary.jsx";
import { practiceReviewPath } from "@/api/user_api/studentPracticeApi.js";
import { useClassroomData } from "./classroomData.js";

function ItemProgress({ done, canComplete, busy, onComplete, pendingLabel = "Chưa hoàn thành" }) {
  if (done) return <Chip size="small" color="success" label="Đã hoàn thành" />;
  if (!canComplete) return <Chip size="small" label={pendingLabel} />;
  return <Button size="small" disabled={busy} onClick={onComplete}>Đánh dấu hoàn thành</Button>;
}

function exercisePath(exercise, courseId) {
  const path = practiceReviewPath(exercise).replace(/\/review(?=\?|$)/, "");
  return path + (path.includes("?") ? "&" : "?") + new URLSearchParams({ course: courseId, courseItem: exercise.id });
}

export default function ClassCourses({ classId, manager, canEdit, canComplete, assignments }) {
  const load = useCallback((signal) => courseApi.classList(classId, signal), [classId]);
  const courses = useClassroomData(load, classId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function perform(action, message) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch {
      setError(message);
    } finally {
      setBusy(false);
    }
  }

  function complete(courseId, itemId) {
    return perform(async () => {
      await courseApi.complete(classId, courseId, itemId);
      courses.reload();
    }, "Chưa lưu được tiến độ.");
  }

  function download(courseId, file) {
    return perform(async () => {
      const { data } = await courseApi.download(classId, courseId, file.id);
      const url = URL.createObjectURL(data);
      const link = document.createElement("a");
      link.href = url;
      link.download = file.name;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "Chưa tải được tài liệu.");
  }

  const progressByCourse = courses.data.map(({ content, progress }) => ({
    lessons: content.lessons,
    exercises: content.lessons.flatMap((lesson) => lesson.exercises),
    done: new Set(progress.map((item) => item.itemId)),
  }));
  const lessonTotal = progressByCourse.reduce((sum, course) => sum + course.lessons.length, 0);
  const lessonDone = progressByCourse.reduce((sum, course) => sum + course.lessons.filter((item) => course.done.has(item.id)).length, 0);
  const exerciseTotal = progressByCourse.reduce((sum, course) => sum + course.exercises.length, 0);
  const exerciseDone = progressByCourse.reduce((sum, course) => sum + course.exercises.filter((item) => course.done.has(item.id)).length, 0);

  return (
    <Stack spacing={1.25}>
      {!manager && !courses.loading && !courses.error && assignments && (
        <Stack direction={{ xs: "column", sm: "row" }} gap={2} sx={{ mb: 2 }}>
          <ProgressSummary label="Tiến độ buổi học" done={lessonDone} total={lessonTotal} unit="buổi" />
          <ProgressSummary label="Tiến độ bài tập" done={exerciseDone + assignments.filter((item) => item.submittedAt).length}
            total={exerciseTotal + assignments.length} unit="bài" />
        </Stack>
      )}
      {!manager && !courses.loading && !courses.error && courses.data.length > 0 && (
        <Stack spacing={1.25}>
          <Typography component="h2" variant="h5" fontWeight={850}>Bài tập trong khóa học ({exerciseTotal})</Typography>
          {exerciseTotal === 0 && <Typography color="text.secondary">Các buổi học chưa có bài tập.</Typography>}
          {courses.data.map(({ id, content }, index) =>
            content.lessons.map((lesson) => lesson.exercises.map((exercise) => {
              const done = progressByCourse[index].done.has(exercise.id);
              return (
                <Stack key={id + exercise.id} direction={{ xs: "column", sm: "row" }}
                  alignItems={{ sm: "center" }} justifyContent="space-between" gap={1}
                  sx={{ bgcolor: "background.paper", border: 1, borderColor: "divider", borderRadius: 3, p: 2 }}>
                  <Stack sx={{ overflowWrap: "anywhere" }}>
                    <Typography variant="body2" color="text.secondary">{content.title} · {lesson.title}</Typography>
                    <Typography fontWeight={700}>{exercise.title || exercise.kind}</Typography>
                  </Stack>
                  <Stack direction="row" alignItems="center" gap={1} sx={{ flexShrink: 0 }}>
                    <ItemProgress done={done} pendingLabel="Chưa nộp" />
                    {canComplete && (
                      <Button component={Link} variant={done ? "outlined" : "contained"} to={exercisePath(exercise, id)}>
                        {done ? "Làm lại" : "Làm bài"}
                      </Button>
                    )}
                  </Stack>
                </Stack>
              );
            }))
          )}
        </Stack>
      )}
      <Typography component="h2" variant="h5" fontWeight={850}>Khóa học</Typography>
      {courses.loading && <Typography role="status">Đang tải khóa học…</Typography>}
      {courses.error && <Alert severity="error" action={<Button onClick={courses.reload}>Thử lại</Button>}>Không tải được khóa học.</Alert>}
      {error && <Alert severity="error">{error}</Alert>}
      {!courses.loading && !courses.error && !courses.data.length && <Typography color="text.secondary">Chưa có khóa học.</Typography>}
      {courses.data.map(({ id, content, progress, students, editableTemplate }) => {
        const completed = new Map(students.map((student) => [student.id, new Set()]));
        progress.forEach((item) => completed.get(item.studentId)?.add(item.itemId));
        const own = completed.get(students[0]?.id);
        const total = content.lessons.reduce((count, lesson) => count + 1 + lesson.exercises.length, 0);
        const itemProgress = (item, exercise = false) => manager
          ? <Typography variant="body2">{students.filter((student) => completed.get(student.id).has(item.id)).length}/{students.length} hoàn thành</Typography>
          : <ItemProgress done={own?.has(item.id)} canComplete={canComplete && !exercise} pendingLabel={exercise ? "Chưa nộp" : undefined}
              busy={busy || courses.loading} onComplete={() => complete(id, item.id)} />;
        return (
          <Accordion key={id} variant="outlined" disableGutters>
            <AccordionSummary expandIcon={<ExpandMoreRounded />}>
              <Typography fontWeight={750}>{content.title}</Typography>
            </AccordionSummary>
            <AccordionDetails>
              <Stack spacing={2}>
                {content.description && <Typography sx={{ whiteSpace: "pre-wrap" }}>{content.description}</Typography>}
                {content.lessons.map((lesson, index) => (
                  <Stack key={lesson.id} spacing={0.75} sx={{ borderTop: "1px solid", borderColor: "divider", pt: 1 }}>
                    <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
                      <Typography fontWeight={700}>{index + 1}. {lesson.title}</Typography>
                      {itemProgress(lesson)}
                    </Stack>
                    {lesson.notes && <Typography sx={{ whiteSpace: "pre-wrap" }}>{lesson.notes}</Typography>}
                    {lesson.materials.map((file) => (
                      <Button key={file.id} sx={{ alignSelf: "flex-start" }} disabled={busy}
                        onClick={() => download(id, file)}>{file.name}</Button>
                    ))}
                    {lesson.exercises.map((exercise) => (
                      <Stack key={exercise.id} direction={{ xs: "column", sm: "row" }} alignItems="flex-start"
                        justifyContent="space-between" gap={1}>
                        {!manager && canComplete ? (
                          <Button component={Link} to={exercisePath(exercise, id)}>{exercise.title}</Button>
                        ) : <Typography>{exercise.title}</Typography>}
                        {itemProgress(exercise, true)}
                        {manager && canEdit && editableTemplate && (
                          <Button color="error" size="small" disabled={busy || courses.loading}
                            onClick={() => {
                              if (!window.confirm(`Xóa bài tập “${exercise.title}” khỏi khóa học “${content.title}” và tất cả lớp dùng khóa học này? Kết quả luyện tập vẫn được giữ.`)) return;
                              perform(async () => {
                                const lessons = content.lessons.map((entry) => entry.id === lesson.id
                                  ? { ...entry, exercises: entry.exercises.filter((item) => item.id !== exercise.id) }
                                  : entry);
                                await courseApi.update(editableTemplate.id, editableTemplate.revision, { ...content, lessons });
                                courses.reload();
                              }, "Không xóa được bài tập. Hãy tải lại khóa học và thử lại.");
                            }}>Xóa bài tập</Button>
                        )}
                      </Stack>
                    ))}
                  </Stack>
                ))}
                {manager && (
                  <Accordion variant="outlined" disableGutters>
                    <AccordionSummary expandIcon={<ExpandMoreRounded />}>Tiến độ từng học sinh</AccordionSummary>
                    <AccordionDetails>
                      <Stack spacing={1}>
                        {!students.length && <Typography>Chưa có học sinh.</Typography>}
                        {students.map((student) => (
                          <details key={student.id}>
                            <summary>{student.name} · {completed.get(student.id).size}/{total}</summary>
                            <ul>
                              {content.lessons.flatMap((lesson) => [lesson, ...lesson.exercises]).map((item) => (
                                <li key={item.id}>{item.title} · {completed.get(student.id).has(item.id) ? "Đã hoàn thành" : "Chưa hoàn thành"}</li>
                              ))}
                            </ul>
                          </details>
                        ))}
                      </Stack>
                    </AccordionDetails>
                  </Accordion>
                )}
              </Stack>
            </AccordionDetails>
          </Accordion>
        );
      })}
    </Stack>
  );
}
