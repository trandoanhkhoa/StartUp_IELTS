import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import {
  Accordion, AccordionDetails, AccordionSummary, Alert, Autocomplete, Box, Button,
  Avatar, Card, CardContent, Chip, Container, Dialog, DialogActions, DialogContent, DialogTitle,
  Divider, Fade, InputAdornment, MenuItem, Paper, Stack, Tab, Tabs, TextField, Typography,
} from "@mui/material";
import ExpandMoreRounded from "@mui/icons-material/ExpandMoreRounded";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import ArchiveOutlinedIcon from "@mui/icons-material/ArchiveOutlined";
import EditRoundedIcon from "@mui/icons-material/EditRounded";
import LibraryBooksRoundedIcon from "@mui/icons-material/LibraryBooksRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import { useAuth } from "@/api/AuthContext.jsx";
import { classroomApi, classroomError } from "@/api/classroomApi.js";
import { courseApi } from "@/api/courseApi.js";
import { kinds, loadExercises } from "./exerciseCatalog.js";
import { useClassroomData } from "./classroomData.js";

const PRIMARY = "#0EA5E9";
const panel = {
  borderRadius: 3, borderColor: "divider", bgcolor: "rgba(255,255,255,0.85)",
  backdropFilter: "blur(10px)",
};

const blankCourse = { title: "", description: "", lessons: [] };
const createLesson = () => ({
  id: crypto.randomUUID(), title: "", notes: "", exercises: [], materials: [],
});

function ExercisePicker({ onAdd, disabled }) {
  const [kind, setKind] = useState("reading");
  const [exercise, setExercise] = useState(null);
  const load = useCallback((signal) => loadExercises(kind, signal), [kind]);
  const exercises = useClassroomData(load, kind);

  return (
    <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
      <TextField size="small" select label="Kỹ năng" value={kind} disabled={disabled}
        onChange={(event) => { setKind(event.target.value); setExercise(null); }}>
        {Object.entries(kinds).map(([key, title]) => <MenuItem key={key} value={key}>{title}</MenuItem>)}
      </TextField>
      <Autocomplete size="small" sx={{ flex: 1 }} options={exercises.data} value={exercise}
        loading={exercises.loading} disabled={disabled}
        onChange={(_, value) => setExercise(value)}
        isOptionEqualToValue={(option, value) => option.id === value.id && option.section === value.section}
        renderInput={(params) => <TextField {...params} label="Chọn đề có sẵn"
          error={Boolean(exercises.error)} helperText={exercises.error && "Không tải được đề."} />} />
      <Button disabled={disabled || !exercise} onClick={() => {
        onAdd({
          id: crypto.randomUUID(), kind, exerciseId: exercise.id, section: exercise.section, title: exercise.label,
        });
        setExercise(null);
      }}>Thêm bài tập</Button>
    </Stack>
  );
}

function LessonEditor({ lesson, index, count, disabled, canUpload, onChange, onMove, onRemove, onUpload }) {
  const [tab, setTab] = useState(0);
  return (
    <Accordion disableGutters variant="outlined" sx={{ borderRadius: 2.5, "&:before": { display: "none" } }}>
      <AccordionSummary expandIcon={<ExpandMoreRounded />}>
        <Stack direction="row" spacing={1.25} alignItems="center">
          <Avatar variant="rounded" sx={{ bgcolor: "rgba(14,165,233,0.12)", color: PRIMARY }}>
            <LibraryBooksRoundedIcon fontSize="small" />
          </Avatar>
          <Stack spacing={0.5}>
            <Typography fontWeight={850}>{index + 1}. {lesson.title || "Buổi học mới"}</Typography>
            <Stack direction="row" gap={0.5} flexWrap="wrap">
              <Chip size="small" label={lesson.materials.length + " tài liệu"} />
              <Chip size="small" label={lesson.exercises.length + " bài tập"} />
            </Stack>
          </Stack>
        </Stack>
      </AccordionSummary>
      <AccordionDetails>
        <Stack spacing={1.5}>
          <TextField label="Tên buổi học" value={lesson.title} disabled={disabled}
            inputProps={{ maxLength: 200 }} onChange={(event) => onChange({ title: event.target.value })} />
          <Stack direction="row" gap={1} flexWrap="wrap">
            <Button disabled={disabled || index === 0} onClick={() => onMove(-1)}>Lên</Button>
            <Button disabled={disabled || index === count - 1} onClick={() => onMove(1)}>Xuống</Button>
            <Button color="error" disabled={disabled} onClick={onRemove}>Bỏ buổi học</Button>
          </Stack>
          <Tabs value={tab} onChange={(_, value) => setTab(value)} variant="scrollable" aria-label="Nội dung buổi học">
            <Tab label="Tài liệu" />
            <Tab label="Bài tập" />
            <Tab label="Ghi chú" />
          </Tabs>
          {tab === 0 && <Stack spacing={1}>
            {lesson.materials.map((file) => (
              <Chip key={file.id} label={file.name} sx={{ alignSelf: "flex-start", maxWidth: "100%" }}
                onDelete={disabled ? undefined : () => onChange({ materials: lesson.materials.filter((item) => item.id !== file.id) })} />
            ))}
            <Button component="label" sx={{ alignSelf: "flex-start" }}
              disabled={disabled || !canUpload || lesson.materials.length >= 20}>
              Tải PDF, DOCX hoặc PPTX
              <input hidden type="file" accept=".pdf,.docx,.pptx" onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) onUpload(file);
              }} />
            </Button>
            {!canUpload && <Typography variant="body2">Lưu khóa học trước khi tải tài liệu.</Typography>}
          </Stack>}
          {tab === 1 && <Stack spacing={1}>
            {lesson.exercises.map((exercise) => (
              <Chip key={exercise.id} label={exercise.title} sx={{ alignSelf: "flex-start", maxWidth: "100%" }}
                onDelete={disabled ? undefined : () => onChange({ exercises: lesson.exercises.filter((item) => item.id !== exercise.id) })} />
            ))}
            {!disabled && <ExercisePicker disabled={lesson.exercises.length >= 20}
              onAdd={(exercise) => onChange({ exercises: [...lesson.exercises, exercise] })} />}
          </Stack>}
          {tab === 2 && (
          <TextField multiline label="Ghi chú buổi học" value={lesson.notes || ""} disabled={disabled}
            inputProps={{ maxLength: 4000 }} onChange={(event) => onChange({ notes: event.target.value })} />
          )}
        </Stack>
      </AccordionDetails>
    </Accordion>
  );
}

export function AdminCourseDesigner() {
  return <CourseDesigner admin />;
}

export default function TeacherCourses() {
  return <CourseDesigner />;
}

function CourseDesigner({ admin = false }) {
  const { profile } = useAuth();
  const courses = useClassroomData(courseApi.list, profile?.id);
  const classes = useClassroomData(classroomApi.list, profile?.id);
  const [showArchived, setShowArchived] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [metadata, setMetadata] = useState(null);
  const [selected, setSelected] = useState(null);
  const [draft, setDraft] = useState(blankCourse);
  const [search, setSearch] = useState("");
  const [classId, setClassId] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const dirty = draft !== (selected?.content ?? blankCourse);
  const hasDraft = Boolean(selected) || dirty;
  const archivedCourses = courses.data.filter((course) => course.archivedAt);
  const filteredCourses = courses.data.filter((course) => !course.archivedAt &&
    course.content.title.toLowerCase().includes(search.trim().toLowerCase()));
  const disabled = busy || Boolean(selected?.archivedAt);

  function select(course) {
    setSelected(course);
    setDraft(course?.content ?? blankCourse);
    setNotice(null);
    setClassId("");
  }

  async function run(action) {
    setNotice(null);
    setBusy(true);
    try {
      const message = await action();
      setNotice({ message });
    } catch (error) {
      setNotice({ error: true, message: classroomError(error, "Không thực hiện được thao tác.") });
    } finally {
      setBusy(false);
    }
  }

  function updateLesson(id, patch) {
    setDraft((current) => ({
      ...current, lessons: current.lessons.map((lesson) => lesson.id === id ? { ...lesson, ...patch } : lesson),
    }));
  }

  function moveLesson(index, delta) {
    const lessons = [...draft.lessons];
    const [lesson] = lessons.splice(index, 1);
    lessons.splice(index + delta, 0, lesson);
    setDraft({ ...draft, lessons });
  }

  return (
    <Fade in timeout={550}>
      <Box
        sx={{
          minHeight: "100vh",
          bgcolor: "#F8FAFC",
          backgroundImage:
            "radial-gradient(1200px 520px at 15% 0%, rgba(14,165,233,0.14), transparent 60%), radial-gradient(900px 520px at 85% 10%, rgba(16,185,129,0.10), transparent 60%)",
          py: { xs: 3, md: 5 },
        }}
      >
        <Container maxWidth={false}>
          {/* HEADER */}
          <Stack
            direction={{ xs: "column", md: "row" }}
            spacing={2}
            alignItems={{ xs: "flex-start", md: "center" }}
            justifyContent="space-between"
            sx={{ mb: 3 }}
          >
            <Stack direction="row" spacing={1.4} alignItems="center">
              <Avatar
                sx={{
                  width: 46,
                  height: 46,
                  borderRadius: 3,
                  bgcolor: "rgba(14,165,233,0.12)",
                  color: PRIMARY,
                }}
              >
                <LibraryBooksRoundedIcon />
              </Avatar>

              <Box>
                <Typography
                  variant="h4"
                  sx={{
                    fontWeight: 950,
                    letterSpacing: -0.9,
                    lineHeight: 1.15,
                  }}
                >
                  {admin ? "Thiết kế khóa học" : "Khóa học"}
                </Typography>
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                  Quản lý khóa học và tài liệu theo buổi
                </Typography>
              </Box>
            </Stack>

            <Stack direction="row" gap={1.2} flexWrap="wrap" alignItems="center">
              {admin && <Button component={Link} to="/admin-course" disabled={busy || dirty}>Về danh sách khóa học</Button>}
              <Button variant="outlined" startIcon={<ArchiveOutlinedIcon />}
                onClick={() => setShowArchived(true)}>
                Đã lưu trữ ({archivedCourses.length})
              </Button>
              <Button
                disabled={busy || dirty}
                onClick={() => setMetadata({ title: "", description: "", creating: true })}
                variant="contained"
                startIcon={<AddRoundedIcon />}
                sx={{
                  textTransform: "none",
                  fontWeight: 900,
                  borderRadius: 2.5,
                  boxShadow: "0 14px 30px rgba(14,165,233,0.22)",
                }}
              >
                Thêm khóa học
              </Button>
            </Stack>
          </Stack>


          {notice && <Alert sx={{ mb: 2 }} severity={notice.error ? "error" : "success"}>{notice.message}</Alert>}
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", lg: "420px minmax(0, 1fr)" }, gap: 2 }}>
            <Card variant="outlined" sx={{ ...panel, alignSelf: "start" }}>
              <CardContent>
                <Stack spacing={1.25}>
                  <TextField label="Tìm khóa học" size="small" value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchRoundedIcon fontSize="small" /></InputAdornment> } }}
                    sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2, bgcolor: "#F8FAFC" } }} />
                  <Divider />
                  {courses.loading && <Typography role="status">Đang tải khóa học…</Typography>}
                  {courses.error && <Alert severity="error" action={<Button onClick={courses.reload}>Thử lại</Button>}>Không tải được khóa học.</Alert>}
                  {!courses.loading && !courses.error && !filteredCourses.length && <Alert severity="info">Không có khóa học phù hợp.</Alert>}
                  {filteredCourses.map((course) => {
                    const active = selected?.id === course.id;
                    return (
                      <Paper key={course.id} variant="outlined" sx={{
                        borderRadius: 2.5, borderColor: active ? "rgba(14,165,233,0.35)" : "divider",
                        bgcolor: active ? "rgba(14,165,233,0.08)" : "transparent",
                        transition: "all 0.18s ease",
                        "&:hover": { transform: "translateY(-2px)", boxShadow: "0 18px 50px rgba(2,6,23,0.08)" },
                      }}>
                        <Button fullWidth disabled={busy || dirty} aria-pressed={active}
                          onClick={() => select(course)} sx={{ p: 1.4, display: "block", textAlign: "left", textTransform: "none", color: "text.primary" }}>
                          <Stack direction="row" spacing={1.2} alignItems="center">
                            <Avatar variant="rounded" sx={{ bgcolor: "rgba(14,165,233,0.12)", color: PRIMARY, fontWeight: 900 }}>
                              {course.content.title.charAt(0).toUpperCase()}
                            </Avatar>
                            <Box sx={{ minWidth: 0 }}>
                              <Typography noWrap fontWeight={900}>{course.content.title}</Typography>
                              <Typography noWrap variant="body2" color="text.secondary">{course.content.description}</Typography>
                            </Box>
                          </Stack>
                          <Stack direction="row" spacing={0.75} sx={{ mt: 1 }}>
                            <Chip size="small" label={course.content.lessons.length + " buổi"} />
                            
                          </Stack>
                        </Button>
                      </Paper>
                    );
                  })}
                </Stack>
              </CardContent>
            </Card>
            {!hasDraft ? <Alert severity="info" sx={{ alignSelf: "start", borderRadius: 3 }}>Chọn hoặc thêm khóa học.</Alert> : (
              <Stack spacing={2}>
                <Card variant="outlined" sx={panel}>
                  <CardContent>
                    <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ xs: "flex-start", sm: "center" }} justifyContent="space-between" gap={1}>
                      <Box sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
                        <Typography variant="h5" fontWeight={950}>{draft.title}</Typography>
                        {draft.description && <Typography color="text.secondary" sx={{ whiteSpace: "pre-wrap" }}>{draft.description}</Typography>}
                      </Box>
                      <Stack direction="row" gap={1} flexWrap="wrap">
                        <Button variant="outlined" disabled={disabled} startIcon={<EditRoundedIcon />}
                          onClick={() => setMetadata({ title: draft.title, description: draft.description || "", creating: false })}>
                          Chỉnh sửa
                        </Button>
                        {selected && !selected.archivedAt && (
                          <Button variant="outlined" color="warning" startIcon={<ArchiveOutlinedIcon />}
                            disabled={busy || dirty} onClick={() => setConfirmArchive(true)}>Bỏ khóa học</Button>
                        )}
                      </Stack>
                    </Stack>
                    <Divider sx={{ my: 2 }} />
                    <Stack direction="row" spacing={1}>
                      <Chip icon={<LibraryBooksRoundedIcon />} label={draft.lessons.length + " buổi"} />
                      {selected?.archivedAt && <Chip label="Đã lưu trữ" />}
                    </Stack>
                  </CardContent>
                </Card>
                <Card variant="outlined" sx={panel}>
                  <CardContent>
                    <Stack spacing={2}>
                      <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
                        <Typography fontWeight={950}>Tài liệu theo buổi</Typography>
                        <Button variant="contained" startIcon={<AddRoundedIcon />} sx={{ borderRadius: 2.5 }}
                          disabled={disabled || draft.lessons.length >= 100}
                          onClick={() => setDraft({ ...draft, lessons: [...draft.lessons, createLesson()] })}>Thêm buổi</Button>
                      </Stack>
                      <Divider />
                      {!draft.lessons.length && <Alert severity="info">Chưa có buổi học nào.</Alert>}
                      {draft.lessons.map((lesson, index) => (
                        <LessonEditor key={lesson.id} lesson={lesson} index={index} count={draft.lessons.length}
                          disabled={disabled} canUpload={Boolean(selected)}
                          onChange={(patch) => updateLesson(lesson.id, patch)}
                          onMove={(delta) => moveLesson(index, delta)}
                          onRemove={() => setDraft({ ...draft, lessons: draft.lessons.filter((item) => item.id !== lesson.id) })}
                          onUpload={(file) => run(async () => {
                            const { data } = await courseApi.upload(selected.id, file);
                            updateLesson(lesson.id, { materials: [...lesson.materials, data] });
                            return "Đã tải tài liệu. Hãy lưu để gắn tài liệu vào buổi học.";
                          })} />
                      ))}
                      <Stack direction="row" gap={1} flexWrap="wrap">
                        <Button variant="contained"
                          disabled={disabled || !dirty || !draft.title.trim() || draft.lessons.some((lesson) => !lesson.title.trim())}
                          onClick={() => run(async () => {
                            const { data } = selected
                              ? await courseApi.update(selected.id, selected.revision, draft)
                              : await courseApi.create(draft);
                            setSelected(data);
                            setDraft(data.content);
                            courses.reload();
                            return "Đã lưu khóa học.";
                          })}>Lưu khóa học</Button>
                        {dirty && <Button disabled={busy} onClick={() => {
                          setDraft(selected?.content ?? blankCourse);
                          courses.reload();
                        }}>Bỏ thay đổi</Button>}
                      </Stack>
                      {selected && !selected.archivedAt && (
                        <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                          <TextField select size="small" label="Lớp nhận khóa học" value={classId} sx={{ minWidth: 220 }}
                            disabled={disabled || dirty || classes.loading}
                            error={Boolean(classes.error)} helperText={classes.error && "Không tải được lớp."}
                            onChange={(event) => setClassId(event.target.value)}>
                            <MenuItem value="">Chọn lớp</MenuItem>
                            {classes.data.filter((item) => !item.archivedAt).map((item) => (
                              <MenuItem key={item.id} value={item.id}>{item.name}</MenuItem>
                            ))}
                          </TextField>
                          <Button variant="outlined" disabled={disabled || dirty || !classId || !draft.lessons.length}
                            onClick={() => run(async () => {
                              const response = await courseApi.publish(selected.id, classId);
                              return response.status === 201 ? "Đã triển khai khóa học vào lớp." : "Lớp đã có khóa học này.";
                            })}>Triển khai vào lớp</Button>
                        </Stack>
                      )}

                    </Stack>
                  </CardContent>
                </Card>
              </Stack>
            )}
          </Box>
        </Container>
        <Dialog open={showArchived} onClose={() => { if (!busy) setShowArchived(false); }}
          aria-labelledby="archived-courses-title" fullWidth maxWidth="sm">
          <DialogTitle id="archived-courses-title">Khóa học đã lưu trữ</DialogTitle>
          <DialogContent dividers>
            <Stack spacing={1.25}>
              {notice && <Alert severity={notice.error ? "error" : "success"}>{notice.message}</Alert>}
              {courses.loading && <Typography role="status">Đang tải khóa học…</Typography>}
              {courses.error && <Alert severity="error" action={<Button onClick={courses.reload}>Thử lại</Button>}>Không tải được khóa học.</Alert>}
              {!courses.loading && !courses.error && !archivedCourses.length && (
                <Typography color="text.secondary">Chưa có khóa học đã lưu trữ.</Typography>
              )}
              {archivedCourses.map((course) => (
                <Paper key={course.id} variant="outlined" sx={{ p: 1.5, borderRadius: 2.5 }}>
                  <Stack direction={{ xs: "column", sm: "row" }} gap={1}
                    justifyContent="space-between" alignItems={{ sm: "center" }}>
                    <Typography fontWeight={750} sx={{ overflowWrap: "anywhere" }}>{course.content.title}</Typography>
                    <Button disabled={busy || courses.loading} onClick={() => run(async () => {
                      await courseApi.restore(course.id);
                      courses.reload();
                      return "Đã khôi phục khóa học.";
                    })}>Khôi phục</Button>
                  </Stack>
                </Paper>
              ))}
            </Stack>
          </DialogContent>
          <DialogActions><Button disabled={busy} onClick={() => setShowArchived(false)}>Đóng</Button></DialogActions>
        </Dialog>
        <Dialog open={confirmArchive} onClose={() => { if (!busy) setConfirmArchive(false); }}
          aria-labelledby="archive-course-title" fullWidth maxWidth="xs">
          <DialogTitle id="archive-course-title">Bỏ khóa học?</DialogTitle>
          <DialogContent>
            <Typography>Khóa học “{selected?.content.title}” sẽ được lưu trữ. Các lớp đã nhận khóa học vẫn giữ nội dung và tiến độ.</Typography>
          </DialogContent>
          <DialogActions>
            <Button disabled={busy} onClick={() => setConfirmArchive(false)}>Hủy</Button>
            <Button variant="contained" color="warning" disabled={busy || !selected}
              onClick={() => run(async () => {
                await courseApi.archive(selected.id);
                select(null);
                courses.reload();
                return "Đã lưu trữ khóa học.";
              }).finally(() => setConfirmArchive(false))}>Bỏ khóa học</Button>
          </DialogActions>
        </Dialog>
        <Dialog open={Boolean(metadata)} onClose={() => setMetadata(null)} fullWidth maxWidth="sm">
          <Box component="form" onSubmit={(event) => {
            event.preventDefault();
            if (!metadata?.title.trim()) return;
            if (metadata.creating) {
              select(null);
              setDraft({ ...blankCourse, title: metadata.title, description: metadata.description });
            } else {
              setDraft({ ...draft, title: metadata.title, description: metadata.description });
            }
            setMetadata(null);
          }}>
            <DialogTitle fontWeight={900}>{metadata?.creating ? "Thêm khóa học" : "Chỉnh sửa khóa học"}</DialogTitle>
            <DialogContent>
              <Stack spacing={2} sx={{ pt: 1 }}>
                <TextField autoFocus required label="Tên khóa học" value={metadata?.title || ""}
                  inputProps={{ maxLength: 200 }} onChange={(event) => setMetadata({ ...metadata, title: event.target.value })} />
                <TextField multiline minRows={3} label="Mô tả khóa học" value={metadata?.description || ""}
                  inputProps={{ maxLength: 4000 }} onChange={(event) => setMetadata({ ...metadata, description: event.target.value })} />
              </Stack>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setMetadata(null)}>Hủy</Button>
              <Button variant="contained" type="submit" disabled={!metadata?.title.trim()}>Áp dụng</Button>
            </DialogActions>
          </Box>
        </Dialog>
      </Box>
    </Fade>
  );
}
