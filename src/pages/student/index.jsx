import usePracticeScores, { hasPracticeScore } from "../general/shared/usePracticeScores.js";
import { createElement, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Alert, Box, Button, Chip, Container, Dialog, DialogActions, DialogContent, DialogTitle,
  IconButton, MenuItem, Paper, Stack, Tab, Tabs, Table, TableBody, TableCell, TableContainer,
  TableFooter, TableHead, TableRow, TextField, Typography,
} from "@mui/material";
import {
  ArrowForwardRounded, CalendarMonthRounded, ChevronLeftRounded, ChevronRightRounded,
  EditOutlined, HistoryRounded, SchoolOutlined, HeadphonesRounded, MenuBookRounded, EditNoteRounded, GraphicEqRounded,
} from "@mui/icons-material";
import { useAuth } from "@/api/AuthContext.jsx";
import { Mascot } from "@/components/Mascot.jsx";
import { practiceReviewPath, studentPracticeApi } from "@/api/user_api/studentPracticeApi.js";
import userApi from "@/api/user_api/userApi.jsx";
import { bandOptions, goalSkills, overallGoal, useGoalPlan, writeGoalPlan } from "./goalPlan.js";

const skills = ["Listening", "Reading", "Writing", "Dictation"];
const goalLabels = ["Overall", ...goalSkills];
const weekdays = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const practiceLinks = { Writing: "/writing", Reading: "/reading", Listening: "/listening", Dictation: "/dictation" };
const practiceCards = [
  { skill: "Listening", description: "Luyện từng phần hoặc làm đề đầy đủ.", icon: HeadphonesRounded },
  { skill: "Reading", description: "Luyện từng bài đọc hoặc thi thử có bấm giờ.", icon: MenuBookRounded },
  { skill: "Writing", description: "Luyện Task 1, Task 2 và xem band ước lượng.", icon: EditNoteRounded },
  { skill: "Dictation", label: "Nghe chép chính tả", description: "Nghe và gõ lại nội dung theo từng câu.", icon: GraphicEqRounded },
];
const practiceSkills = { reading: "Reading", listening: "Listening", "listening-full": "Listening", dictation: "Dictation" };
const dateFormat = new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
const timestamp = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });

function dayKey(date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, "0")).join("-");
}

function addDays(date, days) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function monday(date) {
  return addDays(date, -((date.getDay() + 6) % 7));
}

function dateOnly(key) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function countdown(exam, today) {
  if (!exam) return "Chưa đặt lịch";
  const days = (Date.parse(exam) - Date.parse(dayKey(today))) / 86400000;
  if (days < 0) return "Đã qua ngày thi";
  return days === 0 ? "Hôm nay" : `${days} ngày`;
}

function useHistory(request) {
  const [state, setState] = useState({ items: [], loading: true });
  useEffect(() => {
    const controller = new AbortController();
    request(controller.signal).then(({ data }) => {
      if (!controller.signal.aborted) setState({ items: data, loading: false });
    }).catch(() => {
      if (!controller.signal.aborted) setState({ items: [], error: true, loading: false });
    });
    return () => controller.abort();
  }, [request]);
  return state;
}

function paths(item) {
  if (item.skill === "Writing") {
    return {
      retry: item.writingId ? `/writingtest/${item.writingId}` : null,
      review: `/writing-result/${item.id}`,
    };
  }
  const review = practiceReviewPath(item);
  if (item.kind === "dictation") return { retry: review };
  const [pathname, query] = review.split("?");
  return {
    retry: pathname.replace(/\/review$/, "") + (query ? `?${query}` : ""),
    review: `${review}${query ? "&" : "?"}attempt=${item.id}`,
  };
}

const panel = { borderRadius: 4, borderColor: "#dce6ef", minWidth: 0, overflow: "hidden" };
const accent = "#105c67";
const tableHead = { bgcolor: "#eff5f9", "& th": { fontWeight: 700, whiteSpace: "nowrap" } };

function SectionTitle({ icon, title, action }) {
  return (
    <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{ px: 2.5, pt: 2, pb: 1.5 }}>
      <Stack direction="row" alignItems="center" gap={1} sx={{ "& svg": { color: accent, fontSize: 21 } }}>
        {icon}
        <Typography component="h2" fontWeight={800}>{title}</Typography>
      </Stack>
      {action}
    </Stack>
  );
}

function PlanEditor({ mode, plan, onClose, onSave }) {
  const [draft, setDraft] = useState(plan);
  const [error, setError] = useState(false);
  const editingGoals = mode === "goals";

  function submit(event) {
    event.preventDefault();
    setError(!onSave(draft));
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="dashboard-plan-title">
      <Box component="form" onSubmit={submit}>
        <DialogTitle id="dashboard-plan-title">{editingGoals ? "Chỉnh sửa mục tiêu IELTS" : "Chọn ngày dự thi"}</DialogTitle>
        <DialogContent>
          <Stack gap={2} sx={{ pt: 1 }}>
            {error && <Alert severity="error">Trình duyệt không thể lưu thay đổi.</Alert>}
            {editingGoals ? (
              <>
                <TextField label="Overall" value={overallGoal(draft) || "—"}
                  helperText="Tự tính khi đã chọn band cho cả 4 kỹ năng."
                  slotProps={{ htmlInput: { readOnly: true } }} />
                {goalSkills.map((label) => (
                  <TextField key={label} select label={label} value={draft[label] || "unset"}
                    onChange={(event) => setDraft({ ...draft, [label]: event.target.value === "unset" ? "" : event.target.value })}>
                    <MenuItem value="unset">Chưa đặt</MenuItem>
                    {bandOptions.map((band) => <MenuItem key={band} value={band}>{band}</MenuItem>)}
                  </TextField>
                ))}
              </>
            ) : (
              <TextField type="date" label="Ngày dự thi" value={draft.exam ?? ""}
                onChange={(event) => setDraft({ ...draft, exam: event.target.value })}
                slotProps={{ inputLabel: { shrink: true } }} />
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          {!editingGoals && draft.exam && <Button onClick={() => setDraft({ ...draft, exam: "" })}>Xóa ngày</Button>}
          <Button onClick={onClose}>Hủy</Button>
          <Button variant="contained" type="submit">Lưu</Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

function ActivityCalendar({ month, selected, today, counts, onMonth, onSelect }) {
  const first = monday(month);
  const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const weeks = [];
  for (let start = first; start <= last; start = addDays(start, 7)) {
    weeks.push(weekdays.map((_, index) => addDays(start, index)));
  }

  return (
    <Paper variant="outlined" sx={panel}>
      <SectionTitle title="Lịch luyện tập" icon={<CalendarMonthRounded />} />
      <Box sx={{ px: { xs: 1.25, sm: 2.5 }, pb: 2 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" mb={0.75}>
          <Typography fontWeight={800}>Tháng {month.getMonth() + 1}/{month.getFullYear()}</Typography>
          <Box>
            <Button size="small" onClick={() => onSelect(today)}>Hôm nay</Button>
            <IconButton size="small" aria-label="Tháng trước" onClick={() => onMonth(-1)}><ChevronLeftRounded /></IconButton>
            <IconButton size="small" aria-label="Tháng sau" onClick={() => onMonth(1)}><ChevronRightRounded /></IconButton>
          </Box>
        </Stack>
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 0.5 }}>
          {weekdays.map((day) => <Typography key={day} align="center" variant="caption" color="text.secondary">{day}</Typography>)}
          {weeks.flat().map((day) => {
            const key = dayKey(day);
            const active = key === dayKey(selected);
            const current = key === dayKey(today);
            const count = counts.get(key)?.length ?? 0;
            return (
              <Button key={key} aria-pressed={active} aria-current={current ? "date" : undefined}
                aria-label={`${dateFormat.format(day)}, ${count} bài trong lịch sử`} onClick={() => onSelect(day)}
                sx={{
                  minWidth: 0, minHeight: 34, px: 0, borderRadius: 2,
                  fontWeight: count || current || active ? 800 : 500,
                  color: active ? "#fff" : count ? accent : day.getMonth() === month.getMonth() ? "text.primary" : "text.secondary",
                  bgcolor: active ? accent : count ? "#ddf4ee" : "transparent",
                  border: "1px solid", borderColor: current && !active ? accent : "transparent",
                  "&:hover": { bgcolor: active ? "#0b4953" : "#e8f1f7" },
                }}>
                {day.getDate()}
              </Button>
            );
          })}
        </Box>
        <Stack direction="row" alignItems="center" gap={1} mt={1.5}>
          <Box sx={{ width: 10, height: 10, borderRadius: "50%", bgcolor: "#a4dbc9" }} />
          <Typography variant="caption" color="text.secondary">Có bài trong lịch sử · Chọn ngày để xem tuần tương ứng</Typography>
        </Stack>
      </Box>
    </Paper>
  );
}

function WeeklyStats({ selected, counts, onSelect, loading, partial }) {
  const week = weekdays.map((_, index) => addDays(monday(selected), index));
  const tracked = skills.filter((skill) => practiceLinks[skill]);
  const rows = week.map((day) => {
    const items = counts.get(dayKey(day)) ?? [];
    return tracked.map((skill) => items.filter((item) => item.skill === skill).length);
  });

  return (
    <Paper variant="outlined" sx={panel}>
      <SectionTitle title="Thống kê theo tuần" icon={<Box component="img" src="/pen-ielts/progress.png" alt="" width={28} height={28} />}
        action={<Stack direction="row">
          <IconButton size="small" aria-label="Tuần trước" onClick={() => onSelect(addDays(selected, -7))}><ChevronLeftRounded /></IconButton>
          <IconButton size="small" aria-label="Tuần sau" onClick={() => onSelect(addDays(selected, 7))}><ChevronRightRounded /></IconButton>
        </Stack>} />
      <Typography variant="body2" color="text.secondary" sx={{ px: 2.5, pb: 1.5 }}>
        {dateFormat.format(week[0])} – {dateFormat.format(week[6])}
      </Typography>
      <TableContainer>
        <Table size="small" aria-label="Số bài đã làm trong tuần">
          <TableHead sx={tableHead}>
            <TableRow>
              <TableCell>Ngày</TableCell>
              {tracked.map((skill) => <TableCell key={skill} align="center">{skill}</TableCell>)}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((values, index) => (
              <TableRow key={dayKey(week[index])} selected={dayKey(week[index]) === dayKey(selected)}>
                <TableCell component="th" scope="row" sx={{ whiteSpace: "nowrap" }}>{dateFormat.format(week[index])}</TableCell>
                {values.map((value, column) => (
                  <TableCell key={tracked[column]} align="center"
                    sx={value ? { color: accent, bgcolor: "#ddf4ee", fontWeight: 800 } : undefined}>
                    {value || "—"}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow sx={{ "& th, & td": { fontWeight: 800, color: "text.primary", fontSize: "0.875rem" } }}>
              <TableCell component="th" scope="row">Tổng cộng</TableCell>
              {tracked.map((skill, column) => (
                <TableCell key={skill} align="center">
                  {loading || (skill === "Writing" ? partial.writing : partial.practice)
                    ? "—" : rows.reduce((sum, row) => sum + row[column], 0)}
                </TableCell>
              ))}
            </TableRow>
          </TableFooter>
        </Table>
      </TableContainer>
    </Paper>
  );
}

function resultLabel(item) {
  if (item.skill === "Writing") {
    if (typeof item.band === "number") return `Band ước lượng ${item.band.toFixed(1)}`;
    return item.status === "grading" ? "Đang chấm" : "Chưa có điểm";
  }
  const { correct, total } = item.result ?? {};
  return Number.isFinite(correct) && Number.isFinite(total) ? `${correct}/${total} câu đúng` : "—";
}

function DashboardHistory({ items, writing, practice }) {
  const [selectedSkill, setSkill] = useState(null);
  const skill = selectedSkill ?? items[0]?.skill ?? skills[0];
  const [search, setSearch] = useState("");
  const data = skill === "Writing" ? writing : practice;
  const scores = usePracticeScores(practice.items);
  const matches = items.filter((item) => item.skill === skill &&
    item.title?.toLocaleLowerCase("vi-VN").includes(search.trim().toLocaleLowerCase("vi-VN")));

  return (
    <Paper variant="outlined" sx={panel}>
      <SectionTitle title="Lịch sử làm bài" icon={<HistoryRounded />}
        action={<Button size="small" component={Link} to="/history" endIcon={<ArrowForwardRounded />}>Xem lịch sử</Button>} />
      <Tabs value={skill} onChange={(_, next) => { setSkill(next); setSearch(""); }}
        variant="scrollable" scrollButtons="auto" aria-label="Kỹ năng luyện tập" sx={{ px: 1, borderBottom: 1, borderColor: "divider" }}>
        {skills.map((label, index) => <Tab key={label} label={label} value={label} id={`history-tab-${index}`}
          aria-controls="dashboard-history-panel" sx={{ textTransform: "none", fontWeight: 700 }} />)}
      </Tabs>
      <Box role="tabpanel" id="dashboard-history-panel" aria-labelledby={`history-tab-${skills.indexOf(skill)}`}>
        {practiceLinks[skill] ? (
          <>
            <Stack direction={{ xs: "column", sm: "row" }} gap={1} justifyContent="space-between" sx={{ p: 2 }}>
              <TextField size="small" label="Tìm theo tên bài" value={search} onChange={(event) => setSearch(event.target.value)} />
              <Button component={Link} to={practiceLinks[skill]} endIcon={<ArrowForwardRounded />}>Luyện {skill}</Button>
            </Stack>
            {data.loading && <Typography role="status" sx={{ px: 2, pb: 2 }}>Đang tải lịch sử…</Typography>}
            {data.error && <Alert severity="error" sx={{ mx: 2, mb: 2 }}>Không tải được lịch sử {skill}.</Alert>}
            {!data.loading && !data.error && !matches.length && (
              <Typography color="text.secondary" sx={{ px: 2, pb: 2 }}>
                {search.trim() ? "Không tìm thấy bài phù hợp." : "Bạn chưa có bài nào trong lịch sử kỹ năng này."}
              </Typography>
            )}
            {matches.length > 0 && (
              <TableContainer>
                <Table size="small" aria-label={`Lịch sử ${skill}`} sx={{ minWidth: 650 }}>
                  <TableHead sx={tableHead}>
                    <TableRow>
                      {["Tên bài", "Chi tiết", "Thời gian nộp", "Kết quả", "Thao tác"].map((label) => <TableCell key={label}>{label}</TableCell>)}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {matches.map((item) => {
                      const { retry, review } = paths(item);
                      const result = hasPracticeScore(item.kind) ? scores[item.id] ?? "Đang tính điểm…" : resultLabel(item);
                      return (
                        <TableRow hover key={item.id}>
                          <TableCell component="th" scope="row" sx={{ fontWeight: 700 }}>{item.title}</TableCell>
                          <TableCell>{item.skill === "Writing" ? [item.taskType, `${item.wordCount} từ`].join(" · ")
                            : [item.kind === "listening-full" ? "Trọn bộ" : item.section ? `Phần ${item.section}` : null,
                              item.source === "assignment" ? "Bài được giao" : "Tự luyện"].filter(Boolean).join(" · ")}</TableCell>
                          <TableCell sx={{ whiteSpace: "nowrap" }}>{timestamp.format(item.date)}</TableCell>
                          <TableCell>{result === "—" ? result : <Chip size="small" label={result} />}</TableCell>
                          <TableCell>
                            <Stack direction="row" gap={0.5} sx={{ "& a": { whiteSpace: "nowrap" } }}>
                              {retry && <Button size="small" component={Link} to={retry}>Làm lại</Button>}
                              {review && <Button size="small" component={Link} to={review}>Xem lại</Button>}
                            </Stack>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </>
        ) : <Typography color="text.secondary" sx={{ p: 2 }}>Hệ thống chưa có lịch sử {skill}.</Typography>}
      </Box>
    </Paper>
  );
}

export default function Dashboard() {
  const { profile } = useAuth();
  const account = profile?.id ?? profile?.email;
  return account ? <AccountDashboard key={account} account={account} name={profile.fullname} /> : null;
}

function AccountDashboard({ account, name }) {
  const plan = useGoalPlan(account);
  const [editor, setEditor] = useState(null);
  const [today] = useState(() => addDays(new Date(), 0));
  const [selected, setSelected] = useState(today);
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const practice = useHistory(studentPracticeApi.history);
  const writing = useHistory(userApi.getWritingHistory);

  const items = [
    ...writing.items.map((item) => ({ ...item, skill: "Writing", date: new Date(item.createdAt) })),
    ...practice.items.map((item) => ({ ...item, skill: practiceSkills[item.kind], date: new Date(item.completedAt) })),
  ].filter((item) => item.skill && !Number.isNaN(item.date.getTime()))
    .sort((a, b) => b.date - a.date);
  const counts = new Map();
  for (const item of items) {
    const day = dayKey(item.date);
    if (!counts.has(day)) counts.set(day, []);
    counts.get(day).push(item);
  }

  function select(date) {
    setSelected(date);
    setMonth(new Date(date.getFullYear(), date.getMonth(), 1));
  }

  function save(draft) {
    try {
      writeGoalPlan(account, draft);
    } catch {
      return false;
    }
    setEditor(null);
    return true;
  }

  return (
    <Box component="main" sx={{ minHeight: "100dvh", bgcolor: "#f4f8fb", py: { xs: 2, md: 3 } }}>
      <Container maxWidth="xl">
        <Stack gap={2.5}>
          <Box component="section" aria-labelledby="student-welcome" sx={{
            display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "minmax(0, 1fr) minmax(190px, 36%)" },
            alignItems: "center", overflow: "hidden", color: "white", borderRadius: 4,
            bgcolor: "#11384b", backgroundImage: "linear-gradient(115deg, #102e46 12%, #104962 64%, #146a7b)",
            p: { xs: 2.5, sm: 3, md: 4 },
          }}>
            <Stack spacing={2.25} sx={{ minWidth: 0 }}>
              <Box>
                <Typography id="student-welcome" component="h1" variant="h4" fontWeight={850} sx={{
                  fontSize: { xs: "1.75rem", md: "2.35rem" }, overflowWrap: "anywhere",
                }}>{name ? "Chào " + name : "Góc học IELTS"}</Typography>
                <Typography sx={{ color: "#d4e6ef", mt: 0.75 }}>Chọn bài luyện hoặc xem lại kết quả của bạn.</Typography>
              </Box>
              <Stack direction="row" useFlexGap flexWrap="wrap" gap={1} sx={{
                "& .MuiButton-root": {
                  color: "white", borderColor: "rgba(212, 230, 239, 0.45)", textTransform: "none",
                  "&:hover": { borderColor: "#d4e6ef", bgcolor: "rgba(255, 255, 255, 0.12)" },
                },
              }}>
                <Button component={Link} to="/my-classes" variant="outlined" startIcon={<SchoolOutlined />}>Lớp của tôi</Button>
                <Button component={Link} to="/history" variant="outlined" startIcon={<HistoryRounded />}>Lịch sử</Button>
                <Button component={Link} to="/vocabulary" variant="outlined" startIcon={<MenuBookRounded />}>Từ vựng</Button>
              </Stack>
            </Stack>

            <Box aria-hidden="true" sx={{
              position: "relative", display: "grid", placeItems: "center", isolation: "isolate",
              justifySelf: "center", width: "100%", maxWidth: { xs: 255, md: 340 },
              minHeight: { xs: 155, sm: 178, md: 215 }, mt: { xs: 1.25, sm: 0 },
              "&::before": {
                content: '""', position: "absolute", zIndex: -1, inset: "2% 12%", borderRadius: "50%",
                background: "radial-gradient(ellipse, rgba(114, 225, 255, 0.34), rgba(114, 225, 255, 0) 72%)",
              },
              "&::after": {
                content: '""', position: "absolute", zIndex: -1, inset: "13% 9%", borderRadius: "50%",
                border: "1px solid rgba(191, 235, 255, 0.26)", transform: "rotate(-18deg)",
              },
            }}>
              <Mascot width={{ xs: "58%", sm: "69%" }} sx={{ filter: "drop-shadow(0 14px 16px rgba(4, 27, 47, 0.32))" }} />
              <Box component="img" src="/pen-ielts/reading.png" alt="" width={105} height={103} sx={{
                position: "absolute", left: "4%", top: "20%", width: { xs: 36, md: 52 }, height: "auto",
                borderRadius: 2, transform: "rotate(-12deg)", boxShadow: "0 6px 16px rgba(4, 27, 47, 0.28)",
              }} />
              <Box component="img" src="/pen-ielts/listening.png" alt="" width={105} height={103} sx={{
                position: "absolute", right: "4%", bottom: "13%", width: { xs: 36, md: 52 }, height: "auto",
                borderRadius: 2, transform: "rotate(10deg)", boxShadow: "0 6px 16px rgba(4, 27, 47, 0.28)",
              }} />
            </Box>
          </Box>

          <Box component="section" aria-labelledby="practice-heading">
            <Typography id="practice-heading" component="h2" variant="h6" fontWeight={800} mb={1}>Chọn bài luyện</Typography>
            <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))", lg: "repeat(4, minmax(0, 1fr))" } }}>
              {practiceCards.map(({ skill, label = skill, description, icon }) => (
                <Button key={skill} component={Link} to={practiceLinks[skill]} variant="outlined"
                  startIcon={createElement(icon)} endIcon={<ArrowForwardRounded />}
                  sx={{ p: 1.75, gap: 0.5, justifyContent: "flex-start", textAlign: "left", textTransform: "none",
                    borderRadius: 3, borderColor: "#dce6ef", bgcolor: "white", color: accent,
                    "& .MuiButton-endIcon": { ml: "auto" } }}>
                  <Box>
                    <Typography fontWeight={800} color="text.primary">{label}</Typography>
                    <Typography variant="body2" color="text.secondary">{description}</Typography>
                  </Box>
                </Button>
              ))}
            </Box>
          </Box>

          <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 3fr) minmax(0, 2fr)" } }}>
            <Paper variant="outlined" sx={panel}>
              <SectionTitle title="Mục tiêu IELTS" icon={<Box component="img" src="/pen-ielts/achievement.png" alt="" width={28} height={28} />}
                action={<Button size="small" startIcon={<EditOutlined />} onClick={() => setEditor("goals")}>Đặt mục tiêu</Button>} />
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "1.2fr repeat(4, minmax(0, 1fr))" }, gap: 1, px: 2, pb: 2 }}>
                {goalLabels.map((label) => (
                  <Box key={label} sx={{ p: 1.5, borderRadius: 2.5, gridColumn: { xs: label === "Overall" ? "span 2" : "auto", sm: "auto" },
                    bgcolor: label === "Overall" ? accent : "#eff5f9", color: label === "Overall" ? "#fff" : "#183546" }}>
                    <Typography variant="body2">{label}</Typography>
                    <Typography variant="h5" fontWeight={850}>{(label === "Overall" ? overallGoal(plan) : plan[label]) || "—"}</Typography>
                  </Box>
                ))}
              </Box>
            </Paper>
            <Paper variant="outlined" sx={panel}>
              <SectionTitle title="Lịch thi" icon={<CalendarMonthRounded />}
                action={<Button size="small" startIcon={<EditOutlined />} onClick={() => setEditor("exam")}>{plan.exam ? "Đổi ngày thi" : "Chọn ngày thi"}</Button>} />
              <Stack direction={{ xs: "column", sm: "row" }} gap={1} sx={{ px: 2, pb: 2 }}>
                <Box sx={{ flex: 1, bgcolor: "#eff5f9", borderRadius: 2.5, p: 1.5 }}>
                  <Typography variant="body2" color="text.secondary">Ngày dự thi</Typography>
                  <Typography fontWeight={850} fontSize="1.25rem">{plan.exam ? dateFormat.format(dateOnly(plan.exam)) : "—"}</Typography>
                </Box>
                <Box sx={{ flex: 1, bgcolor: "#ddf4ee", borderRadius: 2.5, p: 1.5, color: accent }}>
                  <Typography variant="body2">Thời gian còn lại</Typography>
                  <Typography fontWeight={850} fontSize="1.25rem">{countdown(plan.exam, today)}</Typography>
                </Box>
              </Stack>
            </Paper>
          </Box>

          {(writing.error || practice.error) && <Alert severity="warning">Không tải được một phần dữ liệu luyện tập.</Alert>}
          {(writing.loading || practice.loading) && <Typography role="status" color="text.secondary">Đang tải hoạt động luyện tập…</Typography>}
          <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 2fr) minmax(0, 3fr)" } }}>
            <ActivityCalendar month={month} selected={selected} today={today} counts={counts} onSelect={select}
              onMonth={(offset) => setMonth(new Date(month.getFullYear(), month.getMonth() + offset, 1))} />
            <WeeklyStats selected={selected} counts={counts} onSelect={select} loading={writing.loading || practice.loading}
              partial={{ writing: writing.error, practice: practice.error }} />
          </Box>
          <DashboardHistory items={items} writing={writing} practice={practice} />
        </Stack>
      </Container>
      {editor && <PlanEditor mode={editor} plan={plan} onClose={() => setEditor(null)} onSave={save} />}
    </Box>
  );
}
