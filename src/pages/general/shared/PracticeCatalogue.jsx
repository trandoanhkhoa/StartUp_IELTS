import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Alert, Box, Button, Chip, Container, Dialog, DialogActions, DialogContent, DialogTitle,
  List, ListItem, ListItemText, Paper, Stack, Typography,
} from "@mui/material";
import { HeadphonesRounded, HistoryRounded, MenuBookRounded } from "@mui/icons-material";
import { practiceAttemptPath, studentPracticeApi } from "@/api/user_api/studentPracticeApi.js";
import { PracticeStatus } from "./PracticeProgress.jsx";

const listening = { name: "Listening", unit: "Part", count: 4, base: "/listening", Icon: HeadphonesRounded };
const reading = { name: "Reading", unit: "Passage", count: 3, base: "/reading", Icon: MenuBookRounded };
const dateTime = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "medium" });

export function PracticeCatalogue({ skill, full = false, children }) {
  const { name, unit, count, base, Icon } = skill === "reading" ? reading : listening;
  return (
    <Box component="main" sx={{ minHeight: "100dvh", bgcolor: "#F6F8FC", pb: 6 }}>
      <Box sx={{ bgcolor: "#102B46", color: "white", py: { xs: 4, md: 6 } }}>
        <Container maxWidth="lg">
          <Stack direction="row" alignItems="center" spacing={2}>
            <Box sx={{ bgcolor: "#234A66", borderRadius: 2, p: 1.25, display: "grid" }}><Icon /></Box>
            <Box>
              <Typography component="h1" variant="h4" fontWeight={800}>IELTS {name} {full ? "trọn bộ" : "bài lẻ"}</Typography>
              <Typography sx={{ color: "#C8DCEB", mt: 0.5 }}>
                {full ? `${count} ${unit.toLowerCase()} mỗi bộ` : `Chọn một ${unit.toLowerCase()} để luyện.`}
              </Typography>
            </Box>
          </Stack>
        </Container>
      </Box>
      <Container maxWidth="lg" sx={{ pt: 3 }}>
        <Stack component="nav" aria-label={`Hình thức luyện ${name}`} direction="row" gap={1} sx={{ mb: 2 }}>
          <Button component={Link} to={base} aria-current={!full ? "page" : undefined}
            variant={full ? "outlined" : "contained"}>Bài lẻ</Button>
          <Button component={Link} to={`${base}-full-tests`} aria-current={full ? "page" : undefined}
            variant={full ? "contained" : "outlined"}>Trọn bộ</Button>
        </Stack>
        {children}
      </Container>
    </Box>
  );
}

export function PracticeFilters({ children }) {
  return <Paper variant="outlined" sx={{ p: 2, mb: 3, borderRadius: 3 }}>{children}</Paper>;
}

export function PracticeGrid({ children }) {
  return (
    <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: {
      xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))",
      md: "repeat(3, minmax(0, 1fr))", lg: "repeat(4, minmax(0, 1fr))",
    } }}>{children}</Box>
  );
}

export function PracticeCard({ title, source, label, details, description, to, status, kind, exerciseId, section = 0 }) {
  const [review, setReview] = useState(false);
  return (
    <Paper component="article" variant="outlined" sx={{ p: 2, borderRadius: 3, display: "flex",
      flexDirection: "column", gap: 1.25, "&:hover": { borderColor: "primary.main" } }}>
      <Typography component="h3" fontWeight={800}>{title}</Typography>
      <Stack direction="row" gap={0.5} flexWrap="wrap">
        <PracticeStatus status={status} />
        {source && <Chip size="small" label={source} />}
        {label && <Chip size="small" variant="outlined" label={label} />}
      </Stack>
      {description && <Typography variant="body2" color="text.secondary">{description}</Typography>}
      {details && <Typography variant="body2" color="text.secondary">{details}</Typography>}
      <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mt: "auto" }}>
        <Button component={Link} to={to} size="small" variant="contained">
          {status === "completed" ? "Làm lại" : "Làm bài"}
        </Button>
        {status === "completed" && (
          <Button size="small" variant="outlined" startIcon={<HistoryRounded />} onClick={() => setReview(true)}>
            Xem lại
          </Button>
        )}
      </Stack>
      {review && <AttemptDialog {...{ title, kind, exerciseId, section }} onClose={() => setReview(false)} />}
    </Paper>
  );
}

function AttemptDialog({ title, kind, exerciseId, section, onClose }) {
  const [request, setRequest] = useState(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    studentPracticeApi.exerciseAttempts(kind, exerciseId, section, controller.signal).then((result) => {
      if (!controller.signal.aborted) setRequest(result);
    }).catch(() => {
      if (!controller.signal.aborted) setRequest({ error: true });
    });
    return () => controller.abort();
  }, [kind, exerciseId, section, reload]);

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="exercise-attempt-title">
      <DialogTitle id="exercise-attempt-title">Các lượt đã nộp</DialogTitle>
      <DialogContent dividers>
        <Typography fontWeight={700} sx={{ mb: 1 }}>{title}</Typography>
        {!request && <Typography role="status">Đang tải lượt làm…</Typography>}
        {request?.error && (
          <Alert severity="error" action={<Button color="inherit" onClick={() => { setRequest(null); setReload((value) => value + 1); }}>Thử lại</Button>}>
            Không tải được các lượt làm.
          </Alert>
        )}
        {request?.limited && (
          <Alert severity="info" sx={{ mb: 1 }}>Danh sách lấy từ 100 bài đã nộp gần nhất. Các lượt cũ hơn có thể chưa hiển thị.</Alert>
        )}
        {request?.items?.length === 0 && (
          <Typography color="text.secondary">
            {request.limited ? "Không tìm thấy lượt của bài này trong lịch sử gần đây." : "Chưa có lượt đã nộp."}
          </Typography>
        )}
        {request?.items?.length > 0 && (
          <List disablePadding>
            {request.items.map((item, index) => (
              <ListItem key={item.id} disableGutters divider={index < request.items.length - 1}
                sx={{ gap: 1 }}
              >
                <ListItemText primary={`Lượt ${request.items.length - index}`}
                  secondary={dateTime.format(new Date(item.completedAt))} />
                <Button component={Link} to={practiceAttemptPath({ kind, exerciseId, section }, item.id)} size="small"
                  aria-label={`Xem lại lượt ${request.items.length - index}`} onClick={onClose}>Xem lại</Button>
              </ListItem>
            ))}
          </List>
        )}
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Đóng</Button></DialogActions>
    </Dialog>
  );
}
