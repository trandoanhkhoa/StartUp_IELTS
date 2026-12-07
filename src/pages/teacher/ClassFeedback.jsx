import { useCallback, useState } from "react";
import {
  Alert, Button, Card, CardContent, Dialog, DialogActions, DialogContent, DialogTitle,
  MenuItem, Stack, TextField, Typography,
} from "@mui/material";
import { classFeedbackApi } from "@/api/classFeedbackApi.js";
import { classroomApi, classroomError } from "@/api/classroomApi.js";
import { courseApi } from "@/api/courseApi.js";
import { useClassroomData } from "./classroomData.js";

const formatDate = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok",
});

function LoadState({ result, message }) {
  if (result.error) return <Alert severity="error" action={<Button onClick={result.reload}>Thử lại</Button>}>{message}</Alert>;
  if (result.loading) return <Typography role="status">Đang tải…</Typography>;
  return null;
}

export default function ClassFeedback({ classId, accountId, manager, canEdit }) {
  const [studentId, setStudentId] = useState("");
  const loadRoster = useCallback((signal) => classroomApi.roster(classId, signal), [classId]);
  const roster = useClassroomData(loadRoster, manager ? accountId : null);
  const selected = roster.data.find((student) => student.id === studentId)?.id ?? "";

  return (
    <Stack component="section" spacing={1.25} aria-label="Nhận xét học sinh">
      <Typography component="h2" variant="h5" fontWeight={850}>Nhận xét học sinh</Typography>
      {manager && (
        <>
          <LoadState result={roster} message="Không tải được danh sách học sinh." />
          {!roster.loading && !roster.error && (roster.data.length ? (
            <TextField select label="Học sinh" value={selected} onChange={(event) => setStudentId(event.target.value)}
              size="small" sx={{ width: "100%", maxWidth: 440 }}>
              <MenuItem value="">Chọn học sinh</MenuItem>
              {roster.data.map((student) => (
                <MenuItem key={student.id} value={student.id}>
                  {student.name ? `${student.name} · ${student.email}` : student.email}
                </MenuItem>
              ))}
            </TextField>
          ) : <Typography color="text.secondary">Lớp chưa có học sinh.</Typography>)}
        </>
      )}
      {(!manager || selected) && (
        <FeedbackHistory key={selected} classId={classId} accountId={accountId}
          manager={manager} canEdit={canEdit} studentId={selected} />
      )}
    </Stack>
  );
}

function FeedbackHistory({ classId, accountId, manager, canEdit, studentId }) {
  const [draft, setDraft] = useState(null);
  const load = useCallback((signal) => manager
    ? classFeedbackApi.list(classId, studentId, signal)
    : classFeedbackApi.own(classId, signal), [classId, manager, studentId]);
  const history = useClassroomData(load, accountId);

  return (
    <>
      {canEdit && <Button variant="outlined" sx={{ alignSelf: "flex-start" }} onClick={() => setDraft({})}>Viết nhận xét</Button>}
      <LoadState result={history} message="Không tải được nhận xét." />
      {!history.loading && !history.error && !history.data.length && (
        <Typography color="text.secondary">Chưa có nhận xét.</Typography>
      )}
      {!history.error && history.data.map((item) => (
        <Card key={item.id} variant="outlined" sx={{ borderRadius: 3 }}>
          <CardContent>
            <Stack spacing={1}>
              <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" gap={1}>
                <Typography variant="body2" color="text.secondary">
                  {item.authorName || "Người viết nhận xét"} · {formatDate.format(new Date(item.createdAt))}
                  {item.updatedAt !== item.createdAt && ` · Đã sửa ${formatDate.format(new Date(item.updatedAt))}`}
                </Typography>
                {canEdit && <Button onClick={() => setDraft(item)}>Sửa nhận xét</Button>}
              </Stack>
              {item.lessonTitle && <Typography variant="body2">Buổi học – {item.lessonTitle}</Typography>}
              {item.period && <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>Giai đoạn – {item.period}</Typography>}
              <Typography sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{item.body}</Typography>
            </Stack>
          </CardContent>
        </Card>
      ))}
      {draft && canEdit && (
        <FeedbackForm classId={classId} accountId={accountId} studentId={studentId} item={draft}
          onClose={() => { setDraft(null); history.reload(); }} />
      )}
    </>
  );
}

function FeedbackForm({ classId, accountId, studentId, item, onClose }) {
  const [body, setBody] = useState(item.body ?? "");
  const [period, setPeriod] = useState(item.period ?? "");
  const [lesson, setLesson] = useState(item.lessonId ? `${item.classCourseId}/${item.lessonId}` : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const loadCourses = useCallback((signal) => courseApi.classList(classId, signal), [classId]);
  const courses = useClassroomData(loadCourses, accountId);
  const lessons = courses.data.flatMap((course) => course.content.lessons.map((entry) => ({
    key: `${course.id}/${entry.id}`, title: `${course.content.title} · ${entry.title}`,
  })));

  async function save(event) {
    event.preventDefault();
    if (busy || !body.trim()) return;
    setBusy(true);
    setError("");
    const [classCourseId = null, lessonId = null] = lesson ? lesson.split("/") : [];
    const data = { body: body.trim(), period: period.trim(), classCourseId, lessonId, revision: item.revision };
    try {
      if (item.id) await classFeedbackApi.update(classId, studentId, item.id, data);
      else await classFeedbackApi.create(classId, studentId, data);
      onClose();
    } catch (requestError) {
      setError(classroomError(requestError, "Không lưu được nhận xét."));
      setBusy(false);
    }
  }

  return (
    <Dialog open fullWidth maxWidth="sm" onClose={busy ? undefined : onClose} aria-labelledby="feedback-form-title">
      <form onSubmit={save}>
        <DialogTitle id="feedback-form-title">{item.id ? "Sửa nhận xét" : "Viết nhận xét"}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField autoFocus required multiline minRows={4} label="Nội dung nhận xét" value={body}
              onChange={(event) => setBody(event.target.value)} slotProps={{ htmlInput: { maxLength: 4000 } }} />
            <TextField label="Giai đoạn học tập (tùy chọn)" value={period} onChange={(event) => setPeriod(event.target.value)}
              slotProps={{ htmlInput: { maxLength: 160 } }} />
            <LoadState result={courses} message="Không tải được danh sách buổi học." />
            <TextField select label="Buổi học (tùy chọn)" value={lesson} onChange={(event) => setLesson(event.target.value)}
              disabled={courses.loading || courses.error}>
              <MenuItem value="">Không liên kết buổi học</MenuItem>
              {lesson && !lessons.some((entry) => entry.key === lesson) && <MenuItem value={lesson}>{item.lessonTitle}</MenuItem>}
              {lessons.map((entry) => <MenuItem key={entry.key} value={entry.key}>{entry.title}</MenuItem>)}
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={onClose}>Đóng</Button>
          <Button type="submit" variant="contained" disabled={busy || !body.trim()}>Lưu nhận xét</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
