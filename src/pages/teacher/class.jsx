import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Alert, Box, Button, Card, CardContent, Chip, Container, MenuItem, Stack, TextField,
  ToggleButton, ToggleButtonGroup, Typography,
} from "@mui/material";
import { AddRounded, GridViewRounded, ViewListRounded } from "@mui/icons-material";
import { useAuth } from "@/api/AuthContext.jsx";
import { classroomApi, classroomError } from "@/api/classroomApi.js";
import { ClassForm, ClassRoster } from "./ClassDialogs.jsx";
import { classStatus, classStatuses, formatClassDate, useClassroomData } from "./classroomData.js";

export default function TeacherClassesPage({ adminView = false }) {
  const { profile, isAdmin } = useAuth();
  const classes = useClassroomData(classroomApi.list, profile?.id);
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("newest");
  const [view, setView] = useState("grid");
  const [dialog, setDialog] = useState(null);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");

  const search = query.trim().toLowerCase();
  const visible = classes.data.filter((item) => (status === "all" || classStatus(item) === status) &&
    `${item.name} ${item.description} ${item.teacherName}`.toLowerCase().includes(search));
  if (sort === "name") visible.sort((a, b) => a.name.localeCompare(b.name, "vi"));
  if (sort === "students") visible.sort((a, b) => b.studentsCount - a.studentsCount);

  function closeForm() {
    setDialog(null);
    if (params.has("create")) setParams({}, { replace: true });
  }

  async function archive(item) {
    if (busy || !window.confirm(`Lưu trữ lớp “${item.name}”?`)) return;
    setBusy(item.id);
    setError("");
    try {
      await classroomApi.archive(item.id);
      classes.reload();
    } catch (requestError) {
      setError(classroomError(requestError, "Chưa lưu trữ được lớp."));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Box component="main" sx={{ minHeight: "100vh", bgcolor: "#F8FAFC", py: { xs: 3, md: 5 } }}>
      <Container maxWidth="xl">
        <Stack spacing={2.5}>
          <Stack direction={{ xs: "column", sm: "row" }} gap={1} justifyContent="space-between">
            <Typography component="h1" variant="h4" fontWeight={900}>Lớp học</Typography>
            <Button variant="contained" startIcon={<AddRounded />} onClick={() => setDialog({ type: "create" })}>Tạo lớp mới</Button>
          </Stack>
          <Stack direction="row" gap={1} flexWrap="wrap">
            <Chip label={`${classes.data.length} lớp`} />
            <Chip color="success" variant="outlined" label={`${classes.data.filter((item) => classStatus(item) === "active").length} lớp đang học`} />
          </Stack>
          <Card variant="outlined" sx={{ borderRadius: 3 }}>
            <CardContent>
              <Stack direction={{ xs: "column", md: "row" }} spacing={1.5}>
                <TextField fullWidth size="small" label="Tìm lớp học" value={query} onChange={(event) => setQuery(event.target.value)} />
                <TextField select size="small" label="Trạng thái" value={status} onChange={(event) => setStatus(event.target.value)} sx={{ minWidth: 160 }}>
                  <MenuItem value="all">Tất cả</MenuItem>
                  {Object.entries(classStatuses).map(([key, item]) => <MenuItem key={key} value={key}>{item.label}</MenuItem>)}
                </TextField>
                <TextField select size="small" label="Sắp xếp" value={sort} onChange={(event) => setSort(event.target.value)} sx={{ minWidth: 160 }}>
                  <MenuItem value="newest">Mới nhất</MenuItem>
                  <MenuItem value="name">Tên lớp</MenuItem>
                  <MenuItem value="students">Số học sinh</MenuItem>
                </TextField>
                <ToggleButtonGroup exclusive size="small" value={view} onChange={(_, value) => value && setView(value)}>
                  <ToggleButton value="grid" aria-label="Dạng lưới"><GridViewRounded /></ToggleButton>
                  <ToggleButton value="list" aria-label="Dạng danh sách"><ViewListRounded /></ToggleButton>
                </ToggleButtonGroup>
              </Stack>
            </CardContent>
          </Card>
          {error && <Alert severity="error">{error}</Alert>}
          {classes.error && <Alert severity="error" action={<Button onClick={classes.reload}>Thử lại</Button>}>Không tải được lớp học.</Alert>}
          {classes.loading && <Typography role="status">Đang tải lớp học…</Typography>}
          {!classes.loading && !classes.error && !visible.length && <Typography>Không có lớp học phù hợp.</Typography>}
          <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: view === "grid" ? { xs: "1fr", md: "repeat(2,minmax(0,1fr))" } : "1fr" }}>
            {visible.map((item) => {
              const meta = classStatuses[classStatus(item)];
              return (
                <Card component="article" key={item.id} variant="outlined" sx={{ borderRadius: 3 }}>
                  <CardContent>
                    <Stack spacing={1.25}>
                      <Stack direction="row" justifyContent="space-between" flexWrap="wrap" gap={1}>
                        <Typography component="h2" variant="h6" fontWeight={850}>{item.name}</Typography>
                        <Chip size="small" label={meta.label} color={meta.color} />
                      </Stack>
                      {item.description && <Typography color="text.secondary" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{item.description}</Typography>}
                      <Typography variant="body2">{item.teacherName} · {item.studentsCount} học sinh</Typography>
                      {adminView && (
                        <>
                          <Typography variant="body2">Khóa học · {item.courses?.length ? item.courses.join(", ") : "Chưa có"}</Typography>
                          <Typography variant="body2">{item.assignmentsCount} bài tập · {item.completedCount}/{item.assignedCount} lượt giao đã hoàn thành</Typography>
                        </>
                      )}
                      {(item.startDate || item.endDate) && <Typography variant="body2" color="text.secondary">{formatClassDate(item.startDate)} – {formatClassDate(item.endDate)}</Typography>}
                      <Stack direction="row" flexWrap="wrap" gap={1}>
                        <Button variant="outlined" component={Link} to={`${adminView ? "/admin-class" : "/teacher-class"}/${item.id}/work`}>Bài tập và tài liệu</Button>
                        <Button variant="outlined" onClick={() => setDialog({ type: "roster", item })}>Học sinh và mã lớp</Button>
                        {!item.archivedAt && (
                          <>
                            <Button onClick={() => setDialog({ type: "edit", item })}>Sửa lớp</Button>
                            <Button color="warning" disabled={Boolean(busy)} onClick={() => archive(item)}>Lưu trữ</Button>
                          </>
                        )}
                      </Stack>
                    </Stack>
                  </CardContent>
                </Card>
              );
            })}
          </Box>
        </Stack>
      </Container>
      {(dialog?.type === "create" || dialog?.type === "edit" || params.has("create")) && dialog?.type !== "roster" && (
        <ClassForm item={dialog?.item} isAdmin={isAdmin} accountId={profile?.id} initialTeacherId={params.get("teacherId") ?? ""} onClose={closeForm}
          onSaved={() => { closeForm(); classes.reload(); }} />
      )}
      {dialog?.type === "roster" && (
        <ClassRoster item={dialog.item} accountId={profile?.id} onClose={() => setDialog(null)} onChange={classes.reload} />
      )}
    </Box>
  );
}
