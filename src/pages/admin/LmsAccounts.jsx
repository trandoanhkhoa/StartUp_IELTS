import { useCallback, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Alert, Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle,
  MenuItem, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  TablePagination, TextField, Typography,
} from "@mui/material";
import { useAuth } from "@/api/AuthContext.jsx";
import { adminLmsApi } from "@/api/adminLmsApi.js";
import { classroomError } from "@/api/classroomApi.js";
import { useClassroomData } from "@/pages/teacher/classroomData.js";
import { AdminLoadState, AdminPage } from "./LmsShared.jsx";

const teacherList = "/admin-teachers";
const studentList = "/admin-students";

export function AdminTeachers() {
  return <AccountList role="Teacher" />;
}

export function AdminStudents() {
  return <AccountList role="Student" />;
}

export function AdminTeacherDetail() {
  return <AccountDetail role="Teacher" />;
}

export function AdminStudentDetail() {
  return <AccountDetail role="Student" />;
}

function AccountList({ role }) {
  const { profile } = useAuth();
  const teacher = role === "Teacher";
  const load = useCallback((signal) => adminLmsApi.accounts(role, signal), [role]);
  const result = useClassroomData(load, profile?.id);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [creating, setCreating] = useState(false);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const match = query.trim().toLowerCase();
  const visible = result.data.filter((item) => `${item.name ?? ""} ${item.email}`.toLowerCase().includes(match) &&
    (status === "all" || item.active === (status === "active")));
  const currentPage = Math.min(page, Math.max(0, Math.ceil(visible.length / pageSize) - 1));
  const start = currentPage * pageSize;
  const rows = teacher ? visible.slice(start, start + pageSize) : visible;
  const tableLabel = teacher ? "Danh sách giáo viên" : "Danh sách học sinh";

  return (
    <AdminPage title={teacher ? "Giáo viên" : "Học sinh"} action={teacher &&
      <Button variant="contained" onClick={() => setCreating(true)}>Tạo tài khoản giáo viên</Button>}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
        <TextField label="Tìm theo tên hoặc email" value={query} fullWidth
          onChange={(event) => { setQuery(event.target.value); setPage(0); }} />
        <TextField select label="Trạng thái" value={status} sx={{ minWidth: 180 }}
          onChange={(event) => { setStatus(event.target.value); setPage(0); }}>
          <MenuItem value="all">Tất cả</MenuItem>
          <MenuItem value="active">Đang hoạt động</MenuItem>
          <MenuItem value="disabled">Đã vô hiệu hóa</MenuItem>
        </TextField>
      </Stack>
      <AdminLoadState result={result} message="Không tải được danh sách tài khoản." />
      {!result.loading && !result.error && !visible.length && <Typography>Không có tài khoản phù hợp.</Typography>}
      {visible.length > 0 && (
        <Paper variant="outlined" sx={{ minWidth: 0, overflow: "hidden" }}>
        <TableContainer aria-label={tableLabel} tabIndex={0}>
          <Table size="small" aria-label={tableLabel} sx={{ minWidth: teacher ? 650 : 560 }}>
            <TableHead sx={{ bgcolor: "action.hover" }}>
              <TableRow sx={{ "& th": { fontWeight: 800 } }}>
                {teacher && <TableCell width={48}>STT</TableCell>}
                <TableCell>Họ tên</TableCell>
                <TableCell>Email</TableCell>
                <TableCell>Trạng thái</TableCell>
                <TableCell align="right">Thao tác</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((item, index) => (
                <TableRow key={item.id} hover>
                  {teacher && <TableCell sx={{ color: "text.secondary" }}>{start + index + 1}</TableCell>}
                  <TableCell component="th" scope="row" sx={{ fontWeight: 700, overflowWrap: "anywhere" }}>
                    {item.name || item.email}
                  </TableCell>
                  <TableCell sx={{ overflowWrap: "anywhere" }}>{item.email}</TableCell>
                  <TableCell><AccountStatus active={item.active} /></TableCell>
                  <TableCell align="right">
                    <Button component={Link} size="small" to={`/admin-detail${teacher ? "teacher" : "student"}?id=${item.id}`}
                      aria-label={`Hồ sơ ${item.name || item.email}`} sx={{ whiteSpace: "nowrap" }}>Hồ sơ</Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        {teacher && (
          <TablePagination
            component="div"
            count={visible.length}
            page={currentPage}
            rowsPerPage={pageSize}
            rowsPerPageOptions={[10, 20, 50]}
            labelRowsPerPage="Số dòng mỗi trang"
            labelDisplayedRows={({ from, to, count }) => `${from}–${to} / ${count} giáo viên`}
            getItemAriaLabel={(type) => type === "next" ? "Trang sau" : "Trang trước"}
            onPageChange={(_, nextPage) => setPage(nextPage)}
            onRowsPerPageChange={(event) => { setPageSize(Number(event.target.value)); setPage(0); }}
            sx={{ "& .MuiTablePagination-toolbar": { flexWrap: "wrap", justifyContent: "flex-end", px: 1 } }}
          />
        )}
        </Paper>
      )}
      {creating && <TeacherForm onClose={() => setCreating(false)} onSaved={() => { setCreating(false); result.reload(); }} />}
    </AdminPage>
  );
}

function AccountStatus({ active }) {
  return <Chip size="small" color={active ? "success" : "default"} label={active ? "Đang hoạt động" : "Đã vô hiệu hóa"} />;
}

function AccountDetail({ role }) {
  const [params] = useSearchParams();
  const id = params.get("id");
  return <AccountProfile key={id} role={role} id={id} />;
}

function AccountProfile({ role, id }) {
  const { profile } = useAuth();
  const teacher = role === "Teacher";
  const load = useCallback((signal) => adminLmsApi.account(role, id, signal), [id, role]);
  const result = useClassroomData(load, id ? profile?.id : null);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const account = result.data.profile;

  async function changeStatus() {
    setBusy(true);
    setError("");
    try {
      await adminLmsApi.accountStatus(role, id, !account.active);
      setConfirming(false);
      result.reload();
    } catch (requestError) {
      setError(classroomError(requestError, "Không cập nhật được trạng thái tài khoản."));
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminPage title={account?.name || (teacher ? "Hồ sơ giáo viên" : "Hồ sơ học sinh")}
      action={<Button component={Link} to={teacher ? teacherList : studentList}>Về danh sách</Button>}>
      {!id && <Alert severity="error">Thiếu mã tài khoản.</Alert>}
      <AdminLoadState result={result} message="Không tải được hồ sơ tài khoản." />
      {error && <Alert severity="error">{error}</Alert>}
      {account && (
        <>
          <Card variant="outlined">
            <CardContent>
              <Stack spacing={1.5} alignItems="flex-start">
                <Typography sx={{ overflowWrap: "anywhere" }}>{account.email}</Typography>
                <AccountStatus active={account.active} />
                <Stack direction="row" flexWrap="wrap" gap={1}>
                  {teacher && <Button variant="outlined" onClick={() => setEditing(true)}>Sửa thông tin</Button>}
                  <Button color={account.active ? "warning" : "primary"} disabled={result.loading} onClick={() => setConfirming(true)}>
                    {account.active ? "Vô hiệu hóa" : "Kích hoạt"}
                  </Button>
                </Stack>
              </Stack>
            </CardContent>
          </Card>
          <Card variant="outlined">
            <CardContent>
              <Typography component="h2" variant="h6" fontWeight={800}>{teacher ? "Lớp phụ trách" : "Lớp đang tham gia"}</Typography>
              {result.data.classrooms.map((item) => (
                <Button key={item.id} component={Link} to={`/admin-class/${item.id}/work`}>
                  {item.name}{item.archivedAt && " · Đã lưu trữ"}
                </Button>
              ))}
              {!result.data.classrooms.length && <Typography color="text.secondary">Chưa có lớp.</Typography>}
              {teacher && <Button component={Link} to={`/admin-class?create=1&teacherId=${account.id}`}>Tạo và phân công lớp</Button>}
            </CardContent>
          </Card>
          {!teacher && <StudentProgress result={result.data} />}
          {editing && <TeacherForm item={account} onClose={() => setEditing(false)}
            onSaved={() => { setEditing(false); result.reload(); }} />}
          <Dialog open={confirming} onClose={busy ? undefined : () => setConfirming(false)}>
            <DialogTitle>{account.active ? "Vô hiệu hóa tài khoản?" : "Kích hoạt tài khoản?"}</DialogTitle>
            <DialogContent>{account.email}</DialogContent>
            <DialogActions>
              <Button disabled={busy} onClick={() => setConfirming(false)}>Hủy</Button>
              <Button disabled={busy} onClick={changeStatus}>Xác nhận</Button>
            </DialogActions>
          </Dialog>
        </>
      )}
    </AdminPage>
  );
}

function StudentProgress({ result }) {
  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={1}>
          <Typography component="h2" variant="h6" fontWeight={800}>Tiến độ học tập</Typography>
          <Typography>{result.practiceCompleted} lượt tự luyện đã hoàn thành</Typography>
          <Typography>{result.submitted}/{result.assigned} lượt bài giao đã nộp · {result.completed} đã xác nhận hoàn thành</Typography>
          <Typography>{result.courseItemsCompleted} mục khóa học đã hoàn thành</Typography>
          <Typography component="h3" fontWeight={800}>Bài làm gần đây</Typography>
          {result.recent.map((item) => (
            <Typography key={item.id} variant="body2">
              {item.title} · {item.assigned ? "Bài được giao" : "Tự luyện"} · {new Date(item.completedAt).toLocaleDateString("vi-VN", { timeZone: "Asia/Bangkok" })}
            </Typography>
          ))}
          {!result.recent.length && <Typography color="text.secondary">Chưa có bài làm.</Typography>}
        </Stack>
      </CardContent>
    </Card>
  );
}

function TeacherForm({ item, onClose, onSaved }) {
  const [form, setForm] = useState({ name: item?.name ?? "", email: item?.email ?? "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const change = (field) => (event) => setForm((old) => ({ ...old, [field]: event.target.value }));

  async function save(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    const identity = { name: form.name.trim(), email: form.email.trim() };
    try {
      if (item) await adminLmsApi.updateTeacher(item.id, identity);
      else await adminLmsApi.createTeacher({ ...identity, password: form.password });
      onSaved();
    } catch (requestError) {
      setError(classroomError(requestError, "Không lưu được tài khoản giáo viên."));
      setBusy(false);
    }
  }

  return (
    <Dialog open fullWidth maxWidth="sm" onClose={busy ? undefined : onClose}>
      <form onSubmit={save}>
        <DialogTitle>{item ? "Sửa thông tin giáo viên" : "Tạo tài khoản giáo viên"}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField required autoFocus label="Họ tên" value={form.name} onChange={change("name")}
              slotProps={{ htmlInput: { maxLength: 100 } }} />
            <TextField required type="email" label="Email" value={form.email} onChange={change("email")}
              slotProps={{ htmlInput: { maxLength: 100 } }} />
            {!item && <TextField required type="password" autoComplete="new-password" label="Mật khẩu"
              value={form.password} onChange={change("password")} helperText="Ít nhất 12 ký tự, tối đa 72 byte UTF-8"
              slotProps={{ htmlInput: { minLength: 12, maxLength: 72 } }} />}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={onClose}>Hủy</Button>
          <Button disabled={busy || !form.name.trim()} type="submit" variant="contained">Lưu</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
