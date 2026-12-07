import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import {
  Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography,
} from "@mui/material";
import { classroomApi, classroomError } from "@/api/classroomApi.js";
import { useClassroomData } from "./classroomData.js";

export function ClassForm({ item, isAdmin, accountId, initialTeacherId = "", onClose, onSaved }) {
  const [form, setForm] = useState({
    name: item?.name ?? "",
    description: item?.description ?? "",
    startDate: item?.startDate ?? "",
    endDate: item?.endDate ?? "",
    teacherId: item?.teacherId ?? initialTeacherId,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const chooseTeacher = isAdmin;
  const teachers = useClassroomData(classroomApi.teachers, chooseTeacher ? accountId : null);
  const hasSelectedTeacher = teachers.data.some((teacher) => teacher.id === form.teacherId);
  const change = (key) => (event) => setForm((value) => ({ ...value, [key]: event.target.value }));

  async function save(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    const values = { ...form, startDate: form.startDate || null, endDate: form.endDate || null, teacherId: isAdmin && form.teacherId !== item?.teacherId ? form.teacherId || null : null };
    try {
      if (item) await classroomApi.update(item.id, values);
      else await classroomApi.create(values);
      onSaved();
    } catch (requestError) {
      setError(classroomError(requestError, "Chưa lưu được lớp học. Hãy thử lại."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth="sm">
      <form onSubmit={save}>
        <DialogTitle>{item ? "Sửa lớp học" : "Tạo lớp học"}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField required autoFocus label="Tên lớp" value={form.name} onChange={change("name")} inputProps={{ maxLength: 120 }} />
            <TextField multiline minRows={2} label="Mô tả" value={form.description} onChange={change("description")} inputProps={{ maxLength: 1000 }} />
            {chooseTeacher && (
              <>
                {teachers.error && <Alert severity="error">Không tải được danh sách giáo viên.</Alert>}
                {!teachers.loading && !teachers.error && !teachers.data.length && <Alert severity="info">Chưa có giáo viên đang hoạt động.</Alert>}
                <TextField select required disabled={teachers.loading || !teachers.data.length}
                  label="Giáo viên phụ trách" value={hasSelectedTeacher || item ? form.teacherId : ""} onChange={change("teacherId")}>
                  {item && !hasSelectedTeacher && form.teacherId === item.teacherId && (
                    <MenuItem value={item.teacherId}>{item.teacherName}</MenuItem>
                  )}
                  {teachers.data.map((teacher) => <MenuItem key={teacher.id} value={teacher.id}>{teacher.name}</MenuItem>)}
                </TextField>
              </>
            )}
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <TextField fullWidth type="date" label="Ngày khai giảng" slotProps={{ inputLabel: { shrink: true } }}
                value={form.startDate} onChange={change("startDate")} />
              <TextField fullWidth type="date" label="Ngày kết thúc" slotProps={{ inputLabel: { shrink: true } }}
                value={form.endDate} onChange={change("endDate")} />
            </Stack>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={busy}>Hủy</Button>
          <Button type="submit" variant="contained" disabled={busy || !form.name.trim() || (chooseTeacher && !item && !hasSelectedTeacher)}>Lưu lớp</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export function ClassRoster({ item, accountId, onClose, onChange }) {
  const load = useCallback((signal) => classroomApi.roster(item.id, signal), [item.id]);
  const roster = useClassroomData(load, accountId);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function changeMembership(action, failure) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await action();
      roster.reload();
      onChange();
    } catch (requestError) {
      setError(classroomError(requestError, failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>Học sinh · {item.name}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {!item.archivedAt && (
            <>
              <Typography>Mã tham gia: <strong style={{ userSelect: "all" }}>{item.joinCode}</strong></Typography>
              <Stack component="form" direction={{ xs: "column", sm: "row" }} spacing={1} onSubmit={(event) => {
                event.preventDefault();
                changeMembership(async () => {
                  await classroomApi.addStudent(item.id, email.trim());
                  setEmail("");
                }, "Chưa thêm được học sinh.");
              }}>
                <TextField fullWidth required type="email" size="small" label="Email học sinh" value={email}
                  onChange={(event) => setEmail(event.target.value)} />
                <Button type="submit" variant="contained" disabled={busy || !email.trim()}>Thêm</Button>
              </Stack>
            </>
          )}
          {error && <Alert severity="error">{error}</Alert>}
          {roster.error && <Alert severity="error">Không tải được danh sách học sinh.</Alert>}
          {roster.loading && <Typography role="status">Đang tải danh sách…</Typography>}
          {!roster.loading && !roster.error && !roster.data.length && <Typography>Lớp chưa có học sinh.</Typography>}
          {roster.data.map((student) => (
            <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1} key={student.id}>
              <Stack sx={{ overflowWrap: "anywhere" }}>
                <Typography fontWeight={800}>{student.name}</Typography>
                <Typography variant="body2" color="text.secondary">{student.email}</Typography>
              </Stack>
              {!item.archivedAt && (
                <Button color="error" size="small" disabled={busy} onClick={() => {
                  if (window.confirm(`Gỡ ${student.name} khỏi lớp?`)) {
                    changeMembership(() => classroomApi.removeStudent(item.id, student.id), "Chưa gỡ được học sinh.");
                  }
                }}>Gỡ khỏi lớp</Button>
              )}
            </Stack>
          ))}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button component={Link} to={`/teacher-student?class=${item.id}`}>Hồ sơ học sinh</Button>
        <Button onClick={onClose} disabled={busy}>Đóng</Button>
      </DialogActions>
    </Dialog>
  );
}
