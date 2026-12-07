import { Link } from "react-router-dom";
import {
  Alert, Avatar, Box, Button, Card, CardContent, Chip, Container, Paper, Stack, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, Typography,
} from "@mui/material";
import { AddRounded, GroupsRounded, SchoolRounded } from "@mui/icons-material";
import { useAuth } from "@/api/AuthContext.jsx";
import { classroomApi } from "@/api/classroomApi.js";
import { classStatus, classStatuses, formatClassDate, useClassroomData } from "./classroomData.js";

const PRIMARY = "#0EA5E9";

function StatCard({ icon, label, value, sub }) {
  return (
    <Card
      elevation={0}
      sx={{
        borderRadius: 3,
        border: "1px solid",
        borderColor: "divider",
        bgcolor: "rgba(255,255,255,0.82)",
        backdropFilter: "blur(10px)",
        transition: "all 0.18s ease",
        "&:hover": {
          transform: "translateY(-2px)",
          boxShadow: "0 18px 50px rgba(2,6,23,0.08)",
        },
      }}
    >
      <CardContent sx={{ p: 2.25 }}>
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          spacing={2}
        >
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Avatar
              sx={{
                width: 42,
                height: 42,
                borderRadius: 3,
                bgcolor: "rgba(14,165,233,0.12)",
                color: PRIMARY,
              }}
            >
              {icon}
            </Avatar>
            <Box>
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {label}
              </Typography>
              <Typography
                variant="h5"
                sx={{ fontWeight: 900, letterSpacing: -0.4, lineHeight: 1.1 }}
              >
                {value}
              </Typography>
              {sub && (
                <Typography variant="caption" sx={{ color: "text.secondary" }}>
                  {sub}
                </Typography>
              )}
            </Box>
          </Stack>
        </Stack>
      </CardContent>
    </Card>
  );
}

export default function TeacherDashboard() {
  const { profile } = useAuth();
  const classes = useClassroomData(classroomApi.list, profile?.id);
  const students = useClassroomData(classroomApi.students, profile?.id);
  const activity = useClassroomData(classroomApi.activity, profile?.id);
  const activeClasses = classes.data.filter((item) => classStatus(item) === "active");
  const activeStudents = students.data.filter((student) => student.active &&
    student.classes.some((item) => !item.archivedAt));
  const upcoming = classes.data.filter((item) => classStatus(item) === "upcoming")
    .sort((first, second) => first.startDate.localeCompare(second.startDate)).slice(0, 4);

  return (
    <Box component="main" sx={{ minHeight: "100vh", bgcolor: "#F8FAFC", py: { xs: 3, md: 5 } }}>
      <Container maxWidth="xl">
        <Stack spacing={3}>
          <Stack direction={{ xs: "column", sm: "row" }} gap={2} justifyContent="space-between">
            <Box>
              <Typography component="h1" variant="h4" fontWeight={900}>Dashboard giáo viên</Typography>
              <Typography color="text.secondary">Xin chào, {profile?.fullname}</Typography>
            </Box>
            <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center">
              <Button component={Link} to="/teacher-student">Học sinh</Button>
              <Button component={Link} to="/teacher-class?create=1" startIcon={<AddRounded />} variant="contained">Tạo lớp mới</Button>
            </Stack>
          </Stack>
          {(classes.error || students.error) && <Alert severity="error" action={
            <Button onClick={() => { classes.reload(); students.reload(); }}>Thử lại</Button>
          }>Không tải được thống kê lớp học.</Alert>}
          <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "repeat(3,1fr)" } }}>
            <StatCard icon={<SchoolRounded />} label="Tổng số lớp" value={classes.loading || classes.error ? "—" : classes.data.length} />
            <StatCard icon={<SchoolRounded />} label="Lớp đang học" value={classes.loading || classes.error ? "—" : activeClasses.length} />
            <StatCard icon={<GroupsRounded />} label="Học sinh đang hoạt động" value={students.loading || students.error ? "—" : activeStudents.length} />
          </Box>
          <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
            <Card variant="outlined" sx={{ flex: 2, borderRadius: 3, minWidth: 0 }}>
              <CardContent>
                <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
                  <Typography component="h2" variant="h6" fontWeight={850}>Lớp phụ trách</Typography>
                  <Button component={Link} to="/teacher-class">Quản lý lớp</Button>
                </Stack>
                <TableContainer component={Paper} elevation={0}>
                  <Table size="small" aria-label="Lớp phụ trách">
                    <TableHead><TableRow><TableCell>Tên lớp</TableCell><TableCell>Học sinh</TableCell><TableCell>Trạng thái</TableCell></TableRow></TableHead>
                    <TableBody>
                      {classes.data.slice(0, 8).map((item) => {
                        const status = classStatuses[classStatus(item)];
                        return (
                          <TableRow key={item.id}>
                            <TableCell>{item.name}</TableCell><TableCell>{item.studentsCount}</TableCell>
                            <TableCell><Chip size="small" label={status.label} color={status.color} /></TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>
                {classes.loading && <Typography role="status" sx={{ mt: 1 }}>Đang tải lớp học…</Typography>}
                {!classes.loading && !classes.error && !classes.data.length && <Typography sx={{ mt: 1 }}>Chưa có lớp học.</Typography>}
              </CardContent>
            </Card>
            <Card variant="outlined" sx={{ flex: 1, borderRadius: 3 }}>
              <CardContent>
                <Typography component="h2" variant="h6" fontWeight={850} sx={{ mb: 1 }}>Sắp khai giảng</Typography>
                {!classes.loading && !classes.error && !upcoming.length && <Typography color="text.secondary">Chưa có lớp sắp khai giảng.</Typography>}
                {upcoming.map((item) => (
                  <Typography key={item.id} sx={{ mb: 1 }}>{item.name} · {formatClassDate(item.startDate)}</Typography>
                ))}
              </CardContent>
            </Card>
          </Stack>
          <Card variant="outlined" sx={{ borderRadius: 3 }}>
            <CardContent>
              <Typography component="h2" variant="h6" fontWeight={850} sx={{ mb: 1 }}>Hoạt động tự luyện gần đây</Typography>
              {activity.error && <Alert severity="error" action={<Button onClick={activity.reload}>Thử lại</Button>}>Không tải được hoạt động.</Alert>}
              {activity.loading && <Typography role="status">Đang tải hoạt động…</Typography>}
              {!activity.loading && !activity.error && !activity.data.length && <Typography color="text.secondary">Chưa có hoạt động kể từ khi học sinh tham gia lớp.</Typography>}
              <Stack spacing={1.5}>
                {activity.data.map((item) => (
                  <Stack key={item.id} direction={{ xs: "column", sm: "row" }} justifyContent="space-between" gap={0.5}>
                    <Typography><strong>{item.studentName}</strong> · {item.title}</Typography>
                    <Typography variant="body2" color="text.secondary">{new Date(item.completedAt).toLocaleString("vi-VN", { timeZone: "Asia/Bangkok" })}</Typography>
                  </Stack>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </Stack>
      </Container>
    </Box>
  );
}
