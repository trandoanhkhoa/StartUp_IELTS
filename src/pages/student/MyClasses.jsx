import { Link } from "react-router-dom";
import { useState } from "react";
import { Alert, Box, Button, Card, Chip, CircularProgress, Container, Stack, TextField, Typography } from "@mui/material";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import CalendarTodayOutlinedIcon from "@mui/icons-material/CalendarTodayOutlined";
import PersonOutlineRoundedIcon from "@mui/icons-material/PersonOutlineRounded";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import { useAuth } from "@/api/AuthContext.jsx";
import { classroomApi, classroomError } from "@/api/classroomApi.js";
import { classStatus, classStatuses, formatClassDate, useClassroomData } from "../teacher/classroomData.js";

export default function MyClasses() {
  const { profile, isStudent } = useAuth();
  const classes = useClassroomData(classroomApi.myClasses, profile?.id);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  async function join(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      await classroomApi.join(code.trim());
      setCode("");
      classes.reload();
      setNotice({ message: "Bạn đã tham gia lớp." });
    } catch (error) {
      setNotice({ error: true, message: classroomError(error, "Chưa tham gia được lớp.") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Box sx={{ bgcolor: "#f8fafc", py: { xs: 3, sm: 5 } }}>
      <Container maxWidth="lg">
        <Stack spacing={{ xs: 3, md: 4 }}>
          <Box component="header">
            <Typography component="h1" fontWeight={800} sx={{ fontSize: { xs: 30, sm: 38 }, letterSpacing: "-0.035em", color: "#0f172a" }}>
              Lớp của tôi
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 0.5 }}>
              Xem bài tập và tài liệu của từng lớp.
            </Typography>
          </Box>

          {isStudent && (
            <Card variant="outlined" sx={{ borderRadius: 4, p: { xs: 2, sm: 3 } }}>
              <Stack direction={{ xs: "column", md: "row" }} justifyContent="space-between" gap={2} alignItems={{ md: "center" }}>
                <Box>
                  <Typography component="h2" fontWeight={750}>Tham gia lớp mới</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                    Nhập mã lớp do giáo viên cung cấp.
                  </Typography>
                </Box>
                <Stack component="form" direction={{ xs: "column", sm: "row" }} gap={1.25} onSubmit={join}>
                  <TextField
                    required
                    size="small"
                    label="Mã lớp"
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    slotProps={{ htmlInput: { maxLength: 16, autoComplete: "off", spellCheck: false } }}
                    sx={{ minWidth: { sm: 200 }, "& .MuiOutlinedInput-root": { borderRadius: 2, minHeight: 44 } }}
                  />
                  <Button type="submit" variant="contained" disableElevation disabled={busy || !code.trim()}
                    sx={{ borderRadius: 2, minHeight: 44, px: 2.25, whiteSpace: "nowrap" }}>
                    {busy ? "Đang tham gia…" : "Tham gia lớp"}
                  </Button>
                </Stack>
              </Stack>
              {notice && <Alert sx={{ mt: 2 }} severity={notice.error ? "error" : "success"}>{notice.message}</Alert>}
            </Card>
          )}

          <Stack component="section" aria-labelledby="my-classes-heading" spacing={2}>
            <Stack direction="row" alignItems="center" gap={1.25}>
              <Typography id="my-classes-heading" component="h2" variant="h6" color="#0f172a">Danh sách lớp</Typography>
              {!classes.loading && !classes.error && (
                <Chip size="small" label={classes.data.length + " lớp"} sx={{ bgcolor: "#e2e8f0", color: "#334155" }} />
              )}
            </Stack>

            {classes.error && <Alert severity="error" action={<Button color="inherit" onClick={classes.reload}>Thử lại</Button>}>Không tải được lớp học.</Alert>}
            {classes.loading && (
              <Stack role="status" direction="row" alignItems="center" gap={1.5} sx={{ py: 2 }}>
                <CircularProgress size={18} aria-hidden="true" />
                <Typography variant="body2" color="text.secondary">Đang tải lớp học…</Typography>
              </Stack>
            )}
            {!classes.loading && !classes.error && !classes.data.length && (
              <Stack alignItems="center" spacing={1} sx={{ py: 5, px: 2, border: "1px dashed #cbd5e1", borderRadius: 4, bgcolor: "background.paper", textAlign: "center" }}>
                <ClassIcon />
                <Typography fontWeight={750}>Bạn chưa tham gia lớp nào</Typography>
                {isStudent && (
                  <Typography variant="body2" color="text.secondary">
                    Dùng mã giáo viên gửi để tham gia lớp đầu tiên.
                  </Typography>
                )}
              </Stack>
            )}

            {classes.data.length > 0 && (
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "repeat(2, minmax(0, 1fr))" }, gap: 2 }}>
                {classes.data.map((item) => {
                  const status = classStatuses[classStatus(item)];
                  const dates = [item.startDate, item.endDate].filter(Boolean).map(formatClassDate);
                  const schedule = dates.length === 2
                    ? dates.join(" – ")
                    : item.startDate ? "Bắt đầu " + dates[0] : "Kết thúc " + dates[0];

                  return (
                    <Card component="article" key={item.id} variant="outlined"
                      sx={{ borderRadius: 4, p: { xs: 2, sm: 2.5 }, display: "flex", flexDirection: "column", gap: 2,
                        "&:focus-within": { borderColor: "#0369a1" } }}>
                      <Stack direction="row" alignItems="flex-start" gap={1.5}>
                        <ClassIcon />
                        <Stack spacing={0.75} sx={{ minWidth: 0, flex: 1 }}>
                          <Typography component="h3" variant="h6" sx={{ color: "#0f172a", lineHeight: 1.3, overflowWrap: "anywhere" }}>
                            {item.name}
                          </Typography>
                          <Chip size="small" label={status.label} color={status.color} variant="outlined" sx={{ alignSelf: "flex-start" }} />
                        </Stack>
                      </Stack>

                      <Stack spacing={0.75} color="#475569">
                        {item.teacherName && (
                          <Stack direction="row" alignItems="center" gap={1}>
                            <PersonOutlineRoundedIcon fontSize="small" />
                            <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>Giáo viên {item.teacherName}</Typography>
                          </Stack>
                        )}
                        {dates.length > 0 && (
                          <Stack direction="row" alignItems="center" gap={1}>
                            <CalendarTodayOutlinedIcon fontSize="small" />
                            <Typography variant="body2">{schedule}</Typography>
                          </Stack>
                        )}
                        {item.description && (
                          <Typography variant="body2" sx={{ pt: 0.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                            {item.description}
                          </Typography>
                        )}
                      </Stack>

                      <Box sx={{ mt: "auto", pt: 1.5, borderTop: "1px solid", borderColor: "divider" }}>
                        <Button component={Link} to={"/my-classes/" + item.id}
                          aria-label={"Bài tập và tài liệu của lớp " + item.name}
                          endIcon={<ArrowForwardRoundedIcon />} sx={{ px: 1, minHeight: 44, borderRadius: 2, color: "#0369a1" }}>
                          Bài tập và tài liệu
                        </Button>
                      </Box>
                    </Card>
                  );
                })}
              </Box>
            )}
          </Stack>
        </Stack>
      </Container>
    </Box>
  );
}

function ClassIcon() {
  return (
    <Box sx={{ display: "grid", placeItems: "center", width: 44, height: 44, flexShrink: 0, borderRadius: 2.5, bgcolor: "#e0f2fe", color: "#0369a1" }}>
      <SchoolOutlinedIcon />
    </Box>
  );
}
