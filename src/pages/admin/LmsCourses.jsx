import { useState } from "react";
import { Link } from "react-router-dom";
import { Accordion, AccordionDetails, AccordionSummary, Alert, Button, Chip, MenuItem, Stack, TextField, Typography } from "@mui/material";
import ExpandMoreRounded from "@mui/icons-material/ExpandMoreRounded";
import { useAuth } from "@/api/AuthContext.jsx";
import { adminLmsApi } from "@/api/adminLmsApi.js";
import { classroomError } from "@/api/classroomApi.js";
import { useClassroomData } from "@/pages/teacher/classroomData.js";
import { AdminLoadState, AdminPage } from "./LmsShared.jsx";

export default function AdminCourses() {
  const { profile } = useAuth();
  const result = useClassroomData(adminLmsApi.courses, profile?.id);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");
  const match = query.trim().toLowerCase();
  const visible = result.data.filter((item) => `${item.content.title} ${item.teacher ?? ""}`.toLowerCase().includes(match) &&
    (status === "all" || Boolean(item.archivedAt) === (status === "archived")));

  async function changeStatus(item) {
    setBusy(item.id);
    setError("");
    try {
      await adminLmsApi.courseStatus(item.id, !item.archivedAt);
      result.reload();
    } catch (requestError) {
      setError(classroomError(requestError, "Không cập nhật được khóa học."));
    } finally {
      setBusy(null);
    }
  }

  return (
    <AdminPage title="Khóa học" action={
      <Button component={Link} to="/admin-course/design" variant="contained">Thiết kế khóa học</Button>
    }>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
        <TextField fullWidth label="Tìm theo tên khóa học hoặc giáo viên" value={query} onChange={(event) => setQuery(event.target.value)} />
        <TextField select label="Trạng thái" value={status} onChange={(event) => setStatus(event.target.value)} sx={{ minWidth: 180 }}>
          <MenuItem value="all">Tất cả</MenuItem>
          <MenuItem value="active">Đang hoạt động</MenuItem>
          <MenuItem value="archived">Đã lưu trữ</MenuItem>
        </TextField>
      </Stack>
      <AdminLoadState result={result} message="Không tải được khóa học." />
      {error && <Alert severity="error">{error}</Alert>}
      {!result.loading && !result.error && !visible.length && <Typography>Không có khóa học phù hợp.</Typography>}
      <Stack spacing={1.5}>
        {visible.map((item) => (
          <Accordion key={item.id} variant="outlined" disableGutters>
            <AccordionSummary expandIcon={<ExpandMoreRounded />}>
              <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" gap={1} width="100%" sx={{ pr: 1 }}>
                <Stack>
                  <Typography fontWeight={800}>{item.content.title}</Typography>
                  <Typography variant="body2" color="text.secondary">{item.teacher || "Chưa có tên giáo viên"} · {item.classrooms.length} lớp</Typography>
                </Stack>
                <Chip size="small" label={item.archivedAt ? "Đã lưu trữ" : "Đang hoạt động"}
                  color={item.archivedAt ? "default" : "success"} sx={{ alignSelf: "flex-start" }} />
              </Stack>
            </AccordionSummary>
            <AccordionDetails>
              <Stack spacing={1.25}>
                {item.content.description && <Typography sx={{ whiteSpace: "pre-wrap" }}>{item.content.description}</Typography>}
                <Typography fontWeight={800}>Lớp sử dụng khóa học</Typography>
                {item.classrooms.length ? (
                  <Stack direction="row" flexWrap="wrap" gap={1}>
                    {item.classrooms.map((entry) => <Button key={entry.id} component={Link}
                      to={`/admin-class/${entry.id}/work`}>{entry.name}</Button>)}
                  </Stack>
                ) : <Typography variant="body2">Chưa triển khai vào lớp.</Typography>}
                <Typography fontWeight={800}>Cấu trúc khóa học</Typography>
                {!item.content.lessons.length && <Typography variant="body2">Chưa có buổi học.</Typography>}
                {item.content.lessons.map((lesson) => (
                  <Stack key={lesson.id} spacing={0.5} sx={{ pl: 1.5, borderLeft: "2px solid", borderColor: "divider" }}>
                    <Typography fontWeight={700}>{lesson.title}</Typography>
                    {lesson.notes && <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>{lesson.notes}</Typography>}
                    {lesson.materials.map((file) => <Typography key={file.id} variant="body2">{file.name}</Typography>)}
                    {lesson.exercises.map((entry) => <Typography key={entry.id} variant="body2">
                      {entry.title || `${entry.kind} #${entry.exerciseId}`}
                    </Typography>)}
                  </Stack>
                ))}
                <Button disabled={Boolean(busy) || result.loading} color={item.archivedAt ? "primary" : "warning"}
                  sx={{ alignSelf: "flex-start" }} onClick={() => changeStatus(item)}>
                  {item.archivedAt ? "Khôi phục khóa học" : "Lưu trữ khóa học"}
                </Button>
              </Stack>
            </AccordionDetails>
          </Accordion>
        ))}
      </Stack>
    </AdminPage>
  );
}
