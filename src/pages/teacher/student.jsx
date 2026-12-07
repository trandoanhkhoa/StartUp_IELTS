import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Alert, Avatar, Box, Button, Chip, Container, Drawer, MenuItem, Paper, Stack, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, TextField, Typography,
} from "@mui/material";
import { useAuth } from "@/api/AuthContext.jsx";
import { classroomApi } from "@/api/classroomApi.js";
import { useClassroomData } from "./classroomData.js";

export default function TeacherStudentsPage() {
  const { profile } = useAuth();
  const students = useClassroomData(classroomApi.students, profile?.id);
  const classes = useClassroomData(classroomApi.list, profile?.id);
  const [params, setParams] = useSearchParams();
  const classId = params.get("class") || "";
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [selectedId, setSelectedId] = useState(null);
  const selected = students.data.find((item) => item.id === selectedId);
  const search = query.trim().toLowerCase();
  const visible = students.data.filter((item) =>
    (!classId || item.classes.some((group) => group.id === classId)) &&
    (status === "all" || item.active === (status === "active")) &&
    `${item.name} ${item.email}`.toLowerCase().includes(search));

  return (
    <Box component="main" sx={{ minHeight: "100vh", bgcolor: "#F8FAFC", py: { xs: 3, md: 5 } }}>
      <Container maxWidth="xl">
        <Stack spacing={2}>
          <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" gap={1}>
            <Typography component="h1" variant="h4" fontWeight={900}>Học sinh</Typography>
            <Button component={Link} to="/teacher-class" variant="outlined">Quản lý thành viên theo lớp</Button>
          </Stack>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
            <TextField size="small" label="Tìm theo tên hoặc email" value={query} onChange={(event) => setQuery(event.target.value)} />
            <TextField select size="small" label="Lớp" value={classes.data.some((item) => item.id === classId) ? classId : ""}
              sx={{ minWidth: 170 }} onChange={(event) => setParams(event.target.value ? { class: event.target.value } : {})}>
              <MenuItem value="">Tất cả lớp</MenuItem>
              {classes.data.map((item) => <MenuItem key={item.id} value={item.id}>{item.name}</MenuItem>)}
            </TextField>
            <TextField select size="small" label="Trạng thái" value={status} onChange={(event) => setStatus(event.target.value)} sx={{ minWidth: 165 }}>
              <MenuItem value="all">Tất cả</MenuItem>
              <MenuItem value="active">Hoạt động</MenuItem>
              <MenuItem value="inactive">Vô hiệu hóa</MenuItem>
            </TextField>
          </Stack>
          {(students.error || classes.error) && <Alert severity="error" action={
            <Button onClick={() => { students.reload(); classes.reload(); }}>Thử lại</Button>
          }>Không tải được danh sách học sinh hoặc lớp.</Alert>}
          {students.loading && <Typography role="status">Đang tải học sinh…</Typography>}
          {!students.loading && !students.error && !visible.length && <Typography>Không có học sinh phù hợp.</Typography>}
          {visible.length > 0 && (
            <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 3 }}>
              <Table aria-label="Học sinh trong lớp">
                <TableHead><TableRow><TableCell>Họ và tên</TableCell><TableCell>Email</TableCell><TableCell>Lớp</TableCell><TableCell /></TableRow></TableHead>
                <TableBody>
                  {visible.map((item) => (
                    <TableRow key={item.id} hover>
                      <TableCell>{item.name}</TableCell><TableCell>{item.email}</TableCell>
                      <TableCell>{item.classes.map((group) => group.name).join(", ")}</TableCell>
                      <TableCell><Button onClick={() => setSelectedId(item.id)}>Xem hồ sơ</Button></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Stack>
      </Container>
      <Drawer anchor="right" open={Boolean(selected)} onClose={() => setSelectedId(null)}>
        {selected && (
          <Stack spacing={2} sx={{ p: 3, width: { xs: "min(100vw, 380px)", sm: 420 } }}>
            <Avatar sx={{ bgcolor: "#0EA5E9" }}>{selected.name[0]?.toUpperCase()}</Avatar>
            <Typography component="h2" variant="h5" fontWeight={850}>{selected.name}</Typography>
            <Typography sx={{ overflowWrap: "anywhere" }}>{selected.email}</Typography>
            <Chip sx={{ alignSelf: "flex-start" }} label={selected.active ? "Hoạt động" : "Vô hiệu hóa"} color={selected.active ? "success" : "default"} />
            <Typography component="h3" fontWeight={800}>Lớp đang quản lý</Typography>
            {selected.classes.map((item) => (
              <Stack key={item.id} gap={0.5}>
                <Typography fontWeight={700}>{item.name}{item.archivedAt ? " · Đã lưu trữ" : ""}</Typography>
                <Typography variant="body2" color="text.secondary">Tham gia {new Date(item.joinedAt).toLocaleDateString("vi-VN", { timeZone: "Asia/Bangkok" })}</Typography>
              </Stack>
            ))}
            <Button onClick={() => setSelectedId(null)}>Đóng</Button>
          </Stack>
        )}
      </Drawer>
    </Box>
  );
}
