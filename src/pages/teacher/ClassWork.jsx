import ClassFeedback from "./ClassFeedback.jsx";
import ClassCourses from "./ClassCourses.jsx";
import { useCallback, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Card, CardContent,
  Chip, Container, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography,
} from "@mui/material";
import ExpandMoreRounded from "@mui/icons-material/ExpandMoreRounded";
import { useAuth } from "@/api/AuthContext.jsx";
import { classWorkApi } from "@/api/classWorkApi.js";
import { classroomError } from "@/api/classroomApi.js";
import { practiceReviewPath, studentPracticeApi } from "@/api/user_api/studentPracticeApi.js";
import AssignmentForm from "./AssignmentForm.jsx";
import ResourceForm from "./ResourceForm.jsx";
import { useClassroomData } from "./classroomData.js";

const statuses = {
  notStarted: ["Chưa bắt đầu", "default"],
  inProgress: ["Đang làm", "info"],
  submitted: ["Đã nộp", "primary"],
  completed: ["Hoàn thành", "success"],
  overdue: ["Quá hạn", "error"],
};

const dateTime = (value) => new Date(value).toLocaleString("vi-VN", { timeZone: "Asia/Bangkok" });

function practicePath(item) {
  const path = practiceReviewPath(item).replace(/\/review(?=\?|$)/, "");
  return `${path}${path.includes("?") ? "&" : "?"}assignment=${item.id}&recipient=${item.recipientId}`;
}

function reviewPath(item, attemptId, classroomId) {
  const path = practiceReviewPath(item);
  const suffix = classroomId ? `&classroom=${classroomId}` : "";
  return `${path}${path.includes("?") ? "&" : "?"}attempt=${attemptId}${suffix}`;
}

function Status({ item }) {
  const [label, color] = statuses[item.status];
  return (
    <Stack direction="row" gap={0.75} flexWrap="wrap">
      <Chip size="small" label={label} color={color} />
      {item.late && <Chip size="small" label="Nộp muộn" variant="outlined" color="warning" />}
    </Stack>
  );
}

function AssignmentHeading({ item }) {
  return (
    <Box>
      <Typography fontWeight={850}>{item.title}</Typography>
      <Typography variant="body2" color="text.secondary">Hạn nộp {dateTime(item.deadline)} (GMT+7)</Typography>
    </Box>
  );
}

export function TeacherClassWork() {
  const { classId } = useParams();
  return <ClassWork key={classId} classId={classId} manager />;
}

export function AdminClassWork() {
  const { classId } = useParams();
  return <ClassWork key={classId} classId={classId} manager adminView />;
}

export function StudentClassWork() {
  const { classId } = useParams();
  return <ClassWork key={classId} classId={classId} />;
}

function ClassWork({ classId, manager = false, adminView = false }) {
  const { profile, isStudent } = useAuth();
  const loadAssignments = useCallback((signal) => manager
    ? classWorkApi.assignments(classId, signal) : classWorkApi.studentAssignments(classId, signal), [classId, manager]);
  const loadResources = useCallback((signal) => classWorkApi.resources(classId, signal), [classId]);
  const work = useClassroomData(loadAssignments, profile?.id);
  const resources = useClassroomData(loadResources, profile?.id);
  const [dialog, setDialog] = useState(null);
  const [details, setDetails] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const classroom = work.data.classroom;
  const assignments = work.data.assignments ?? [];
  const canEdit = manager && classroom && !classroom.archivedAt;

  async function perform(action, message) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (requestError) {
      setError(classroomError(requestError, message));
    } finally {
      setBusy(false);
    }
  }

  function showDictation(attemptId, name) {
    perform(async () => {
      const { data } = manager ? await classWorkApi.result(classId, attemptId) : await studentPracticeApi.attempt(attemptId);
      setDetails({ name, result: data });
    }, "Không tải được kết quả Dictation.");
  }

  function download(item) {
    perform(async () => {
      const { data } = await classWorkApi.download(classId, item.id);
      const url = URL.createObjectURL(data);
      const link = document.createElement("a");
      link.href = url;
      link.download = item.fileName;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "Không tải được tài liệu.");
  }

  function resultButton(item, attemptId, name) {
    return item.kind === "dictation" ? (
      <Button disabled={busy} onClick={() => showDictation(attemptId, name)}>Xem kết quả</Button>
    ) : <Button component={Link} to={reviewPath(item, attemptId, manager ? classId : null)}>Xem kết quả</Button>;
  }

  return (
    <Box component="main" sx={{ minHeight: "100vh", bgcolor: "#F8FAFC", py: { xs: 3, md: 5 } }}>
      <Container maxWidth="lg">
        <Stack spacing={2.5}>
          <Button sx={{ alignSelf: "flex-start" }} component={Link} to={adminView ? "/admin-class" : manager ? "/teacher-class" : "/my-classes"}>Về danh sách lớp</Button>
          <Typography component="h1" variant="h4" fontWeight={900}>{classroom?.name || "Bài tập và tài liệu lớp"}</Typography>
          {classroom?.archivedAt && <Chip label="Đã lưu trữ" sx={{ alignSelf: "flex-start" }} />}
          {error && <Alert severity="error" onClose={() => setError("")}>{error}</Alert>}
          {classroom && profile?.id && <ClassFeedback key={profile.id} classId={classId} accountId={profile.id} manager={manager} canEdit={canEdit} />}
          {classroom && <ClassCourses key={classId} classId={classId} manager={manager} canEdit={canEdit} canComplete={isStudent && !classroom.archivedAt}
            assignments={!work.loading && !work.error ? assignments : null} />}
          {work.error && <Alert severity="error" action={<Button onClick={work.reload}>Thử lại</Button>}>Không tải được bài tập của lớp.</Alert>}
          {work.loading && <Typography role="status">Đang tải bài tập…</Typography>}
          {classroom && (
            <Stack spacing={1.25}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
                <Typography component="h2" variant="h5" fontWeight={850}>{manager ? "Bài tập" : "Bài tập giao riêng cho lớp"}</Typography>
                {canEdit && <Button variant="contained" onClick={() => setDialog({ type: "assignment" })}>Giao bài</Button>}
              </Stack>
              {!work.loading && !work.error && !assignments.length && <Typography color="text.secondary">{manager ? "Chưa có bài tập." : "Chưa có bài tập giao riêng cho lớp."}</Typography>}
              {assignments.map((item) => manager ? (
                <Accordion key={item.id} variant="outlined" disableGutters>
                  <AccordionSummary expandIcon={<ExpandMoreRounded />}>
                    <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" width="100%" gap={1}>
                      <AssignmentHeading item={item} />
                      <Typography variant="body2">
                        {item.recipients.filter((recipient) => recipient.submittedAt).length}/{item.recipients.length} đã nộp
                      </Typography>
                    </Stack>
                  </AccordionSummary>
                  <AccordionDetails>
                    <Stack spacing={1.5}>
                      {item.description && <Typography sx={{ whiteSpace: "pre-wrap" }}>{item.description}</Typography>}
                      {canEdit && (
                        <Button color="error" disabled={busy || work.loading} sx={{ alignSelf: "flex-start" }}
                          onClick={() => {
                            if (window.confirm(`Xóa bài tập “${item.title}” khỏi lớp này? Danh sách nộp bài sẽ bị xóa. Học sinh vẫn giữ kết quả trong lịch sử luyện tập.`)) {
                              perform(async () => {
                                await classWorkApi.deleteAssignment(classId, item.id);
                                work.reload();
                              }, "Không xóa được bài tập.");
                            }
                          }}>Xóa bài tập</Button>
                      )}
                      {item.recipients.map((recipient) => (
                        <Stack key={recipient.id} direction={{ xs: "column", md: "row" }}
                          justifyContent="space-between" gap={1} sx={{ borderTop: "1px solid", borderColor: "divider", pt: 1.5 }}>
                          <Box>
                            <Typography fontWeight={750}>{recipient.studentName}</Typography>
                            <Typography variant="body2" color="text.secondary">{recipient.studentEmail}</Typography>
                            {recipient.submittedAt && <Typography variant="caption">Nộp lúc {dateTime(recipient.submittedAt)}</Typography>}
                          </Box>
                          <Stack direction="row" flexWrap="wrap" alignItems="center" gap={1}>
                            <Status item={recipient} />
                            {recipient.submittedAt && resultButton(item, recipient.attemptId, recipient.studentName)}
                            {canEdit && recipient.status === "submitted" && (
                              <Button disabled={busy} onClick={() => perform(async () => {
                                await classWorkApi.complete(classId, item.id, recipient.id);
                                work.reload();
                              }, "Chưa xác nhận được kết quả.")}>Xác nhận hoàn thành</Button>
                            )}
                          </Stack>
                        </Stack>
                      ))}
                    </Stack>
                  </AccordionDetails>
                </Accordion>
              ) : (
                <Card key={item.id} variant="outlined" sx={{ borderRadius: 3 }}>
                  <CardContent>
                    <Stack spacing={1}>
                      <Stack direction="row" flexWrap="wrap" justifyContent="space-between" gap={1}>
                        <AssignmentHeading item={item} />
                        <Status item={item.submittedAt ? { ...item, status: "completed" } : item} />
                      </Stack>
                      {item.description && <Typography sx={{ whiteSpace: "pre-wrap" }}>{item.description}</Typography>}
                      <Stack direction="row" justifyContent="flex-end" gap={1}>
                        {item.submittedAt ? resultButton(item, item.attemptId, item.title) : !classroom.archivedAt && (
                          <Button variant="contained" component={Link} to={practicePath(item)}>Làm bài</Button>
                        )}
                      </Stack>
                    </Stack>
                  </CardContent>
                </Card>
              ))}
            </Stack>
          )}
          <Stack spacing={1.25}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
              <Typography component="h2" variant="h5" fontWeight={850}>Tài liệu lớp</Typography>
              {canEdit && <Button variant="outlined" onClick={() => setDialog({ type: "resource" })}>Tải lên</Button>}
            </Stack>
            {resources.error && <Alert severity="error" action={<Button onClick={resources.reload}>Thử lại</Button>}>Không tải được tài liệu.</Alert>}
            {resources.loading && <Typography role="status">Đang tải tài liệu…</Typography>}
            {!resources.loading && !resources.error && !resources.data.length && <Typography color="text.secondary">Chưa có tài liệu.</Typography>}
            {resources.data.map((item) => (
              <Card key={item.id} variant="outlined" sx={{ borderRadius: 3 }}>
                <CardContent>
                  <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" gap={1}>
                    <Box sx={{ overflowWrap: "anywhere" }}>
                      <Typography fontWeight={850}>{item.title}</Typography>
                      <Typography variant="body2" color="text.secondary">{item.category} · {item.fileName} · {Math.ceil(item.size / 1024)} KB</Typography>
                      {item.description && <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>{item.description}</Typography>}
                    </Box>
                    <Stack direction="row" flexWrap="wrap" gap={0.5}>
                      <Button disabled={busy} onClick={() => download(item)}>Tải xuống</Button>
                      {canEdit && (
                        <>
                          <Button onClick={() => setDialog({ type: "resource", item })}>Sửa</Button>
                          <Button color="error" disabled={busy} onClick={() => {
                            if (window.confirm(`Xóa tài liệu “${item.title}”?`)) perform(async () => {
                              await classWorkApi.deleteResource(classId, item.id);
                              resources.reload();
                            }, "Chưa xóa được tài liệu.");
                          }}>Xóa</Button>
                        </>
                      )}
                    </Stack>
                  </Stack>
                </CardContent>
              </Card>
            ))}
          </Stack>
        </Stack>
      </Container>
      {dialog?.type === "assignment" && <AssignmentForm classId={classId} onClose={() => setDialog(null)}
        onSaved={() => { setDialog(null); work.reload(); }} />}
      {dialog?.type === "resource" && <ResourceForm classId={classId} item={dialog.item} onClose={() => setDialog(null)}
        onSaved={() => { setDialog(null); resources.reload(); }} />}
      {details && (
        <Dialog open onClose={() => setDetails(null)} fullWidth maxWidth="sm">
          <DialogTitle>{details.name} · Dictation</DialogTitle>
          <DialogContent>
            <Typography fontWeight={800}>{details.result.correct ?? 0}/{details.result.total ?? 0} câu đúng</Typography>
            <Stack component="ol" spacing={1}>
              {Array.isArray(details.result.answers) && details.result.answers.map((answer, index) => (
                <Box component="li" key={index} sx={{ overflowWrap: "anywhere" }}>
                  {answer.skipped ? "Bỏ qua" : `${String(answer.answer ?? "")} · ${answer.correct ? "Đúng" : "Sai"}`}
                </Box>
              ))}
            </Stack>
          </DialogContent>
          <DialogActions><Button onClick={() => setDetails(null)}>Đóng</Button></DialogActions>
        </Dialog>
      )}
    </Box>
  );
}
