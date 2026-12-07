import { useCallback, useState } from "react";
import { Autocomplete, Box, Card, CardContent, LinearProgress, Stack, TextField, Typography } from "@mui/material";
import { useAuth } from "@/api/AuthContext.jsx";
import { adminLmsApi } from "@/api/adminLmsApi.js";
import { classroomApi } from "@/api/classroomApi.js";
import { useClassroomData } from "@/pages/teacher/classroomData.js";
import { AdminLoadState, AdminPage } from "./LmsShared.jsx";

const number = new Intl.NumberFormat("vi-VN");

export default function AdminDashboard() {
  const { profile } = useAuth();
  const [selected, setSelected] = useState(null);
  const classes = useClassroomData(classroomApi.list, profile?.id);

  return (
    <AdminPage title="Tổng quan LMS">
      <Autocomplete options={classes.data} value={selected} onChange={(_, item) => setSelected(item)}
        loading={classes.loading} getOptionLabel={(item) => `${item.name} · ${item.teacherName}`}
        isOptionEqualToValue={(a, b) => a.id === b.id} getOptionKey={(item) => item.id}
        noOptionsText="Không tìm thấy lớp" sx={{ maxWidth: 460 }}
        renderInput={(params) => <TextField {...params} label="Tìm và lọc theo lớp" placeholder="Toàn hệ thống" />} />
      {classes.error && <AdminLoadState result={classes} message="Không tải được bộ lọc lớp." />}
      <Overview key={selected?.id ?? "all"} classId={selected?.id} accountId={profile?.id} />
    </AdminPage>
  );
}

function Overview({ classId, accountId }) {
  const load = useCallback((signal) => adminLmsApi.dashboard(classId, signal), [classId]);
  const result = useClassroomData(load, accountId);
  const { assigned, submitted, completed, completedPractice, students, teachers, classrooms, courses } = result.data;
  const percent = assigned ? Math.round(completed / assigned * 100) : 0;
  const metrics = [
    ["Học sinh", students], ["Giáo viên", teachers], ["Lớp học", classrooms],
    [classId ? "Khóa học trong lớp" : "Khóa học mẫu", courses],
    ["Bài giao đã hoàn thành", completed],
    [classId ? "Lượt tự luyện của học sinh trong lớp" : "Lượt tự luyện đã hoàn thành", completedPractice],
  ];

  return (
    <>
      <AdminLoadState result={result} message="Không tải được số liệu tổng quan." />
      {!result.error && !result.loading && assigned !== undefined && (
        <>
          <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", lg: "repeat(3, 1fr)" } }}>
            {metrics.map(([label, value]) => (
              <Card variant="outlined" key={label} sx={{ borderRadius: 3 }}>
                <CardContent>
                  <Typography color="text.secondary">{label}</Typography>
                  <Typography variant="h4" fontWeight={850} sx={{ mt: 0.75 }}>{number.format(value)}</Typography>
                </CardContent>
              </Card>
            ))}
          </Box>
          <Card variant="outlined" sx={{ borderRadius: 3 }}>
            <CardContent>
              <Stack spacing={1.5}>
                <Typography component="h2" variant="h6" fontWeight={800}>Tiến độ bài tập được giao</Typography>
                <Typography>{number.format(submitted)} đã nộp · {number.format(completed)} đã hoàn thành · {number.format(assigned)} lượt được giao</Typography>
                <LinearProgress variant="determinate" value={percent} aria-label="Tỷ lệ hoàn thành" sx={{ height: 8, borderRadius: 4 }} />
                <Typography variant="body2" color="text.secondary">{assigned ? `${percent}% lượt giao đã được xác nhận hoàn thành` : "Chưa có lượt giao bài."}</Typography>
              </Stack>
            </CardContent>
          </Card>
        </>
      )}
    </>
  );
}
