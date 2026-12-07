import { MascotLoading } from "@/components/Mascot.jsx";
import { useEffect, useId, useState } from "react";
import { Link } from "react-router-dom";
import { Alert, Box, Button, ButtonBase, Chip, Container, Dialog, DialogContent, DialogTitle, IconButton, MenuItem, Pagination, Paper, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import EditNoteRoundedIcon from "@mui/icons-material/EditNoteRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import ImageOutlinedIcon from "@mui/icons-material/ImageOutlined";
import ZoomInRoundedIcon from "@mui/icons-material/ZoomInRounded";
import { exerciseImageUrl } from "@/api/exerciseImageUrl.js";
import userApi from "@/api/user_api/userApi.jsx";

const pageSize = 15;
const options = (items, name) => [...new Set(items.map((item) => item[name]).filter(Boolean))].sort();

export default function WritingPage() {
  const [task, setTask] = useState("Task 1");
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [source, setSource] = useState("");
  const [type, setType] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [facets, setFacets] = useState([]);
  const [result, setResult] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    userApi.getWritingFilters(controller.signal).then(({ data }) => {
      if (!controller.signal.aborted) setFacets(data);
    }).catch(() => {});
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    const controller = new AbortController();
    userApi.getallWritings({ page, pageSize, search: term, taskType: task, source, type, category, status: "visible" }, controller.signal)
      .then(({ data }) => { if (!controller.signal.aborted) setResult(data); })
      .catch(() => { if (!controller.signal.aborted) setResult({ error: true }); });
    return () => controller.abort();
  }, [task, term, page, source, type, category, attempt]);

  function filter(setter, value) {
    setResult(null);
    setPage(1);
    setter(value);
  }
  const available = facets.filter((item) => item.taskType === task);

  return (
    <Box component="main" sx={{ minHeight: "100dvh", bgcolor: "#F6F8FC", pb: 5 }}>
      <Box sx={{ bgcolor: "#102B46", color: "white", py: 4 }}>
        <Container maxWidth="lg">
          <Stack direction="row" alignItems="center" spacing={2}>
            <EditNoteRoundedIcon fontSize="large" />
            <Box>
              <Typography component="h1" variant="h4" fontWeight={850}>IELTS Academic Writing</Typography>
              <Typography sx={{ color: "#C8DCEB" }}>Chọn đề Task 1 hoặc Task 2 để luyện viết.</Typography>
            </Box>
          </Stack>
        </Container>
      </Box>
      <Container maxWidth="lg" sx={{ pt: 2.5 }}>
        <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center" sx={{ mb: 2 }}>
          <ToggleButtonGroup exclusive value={task} size="small" aria-label="Chọn task" onChange={(_, value) => {
            if (value && value !== task) {
              filter(setTask, value);
              setSource("");
              setType("");
              setCategory("");
            }
          }}>
            <ToggleButton value="Task 1">Task 1</ToggleButton>
            <ToggleButton value="Task 2">Task 2</ToggleButton>
          </ToggleButtonGroup>
          <Button component={Link} to="/writing-full" variant="outlined">Luyện trọn bộ</Button>
          <Button component={Link} to="/writingtest" variant="outlined">Luyện viết tự do</Button>
          <Button component={Link} to="/history">Lịch sử Writing</Button>
        </Stack>
        <Paper component="form" onSubmit={(event) => {
          event.preventDefault();
          if (search.trim() !== term || page !== 1) filter(setTerm, search.trim());
        }} variant="outlined" sx={{ p: 1.5, mb: 2, borderRadius: 2 }}>
          <Stack direction={{ xs: "column", md: "row" }} spacing={1}>
            <TextField size="small" fullWidth label="Tìm đề Writing" value={search} onChange={(event) => setSearch(event.target.value)} />
            <Button type="submit">Tìm kiếm</Button>
            <TextField select size="small" label="Nguồn" value={source} onChange={(event) => filter(setSource, event.target.value)} sx={{ minWidth: 135 }}>
              <MenuItem value="">Tất cả nguồn</MenuItem>
              {options(available, "source").map((item) => <MenuItem key={item} value={item}>{item}</MenuItem>)}
            </TextField>
            <TextField select size="small" label="Dạng đề" value={type} onChange={(event) => filter(setType, event.target.value)} sx={{ minWidth: 160 }}>
              <MenuItem value="">Tất cả dạng đề</MenuItem>
              {options(available, "type").map((item) => <MenuItem key={item} value={item}>{item}</MenuItem>)}
            </TextField>
            {task === "Task 2" && <TextField select size="small" label="Chủ đề" value={category} onChange={(event) => filter(setCategory, event.target.value)} sx={{ minWidth: 160 }}>
              <MenuItem value="">Tất cả chủ đề</MenuItem>
              {options(available, "category").map((item) => <MenuItem key={item} value={item}>{item}</MenuItem>)}
            </TextField>}
          </Stack>
        </Paper>
        {!result && <MascotLoading label="Đang tải kho đề…" />}
        {result?.error && <Alert severity="error" action={<Button onClick={() => filter(setAttempt, attempt + 1)}>Thử lại</Button>}>Không tải được kho đề Writing.</Alert>}
        {result?.items?.length === 0 && <Typography color="text.secondary">Không tìm thấy đề phù hợp.</Typography>}
        <Box sx={{ display: "grid", gridTemplateColumns: { sm: "repeat(2, minmax(0, 1fr))", lg: "repeat(3, minmax(0, 1fr))" }, gap: 1.5 }}>
          {result?.items?.map((item) => <WritingCard key={item.id} item={item} />)}
        </Box>
        {(result?.totalPages ?? 0) > 1 && (
          <Pagination page={page} count={result.totalPages} onChange={(_, value) => { setResult(null); setPage(value); }} sx={{ mt: 3, display: "flex", justifyContent: "center" }} />
        )}
      </Container>
    </Box>
  );
}

function WritingCard({ item }) {
  const title = item.title || item.taskType;
  const taskOne = item.taskType === "Task 1";
  const tags = [...new Set([item.type, item.source, item.category].filter(Boolean))];

  return (
    <Paper component="article" variant="outlined"
      sx={{ borderRadius: 3, minWidth: 0, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      {taskOne && <WritingThumbnail key={item.imageUrl} url={item.imageUrl} title={title} />}
      <Stack alignItems="flex-start" gap={1} sx={{ flex: 1, p: 2, minWidth: 0 }}>
        <Typography component="h2" fontWeight={800} lineHeight={1.35} sx={{ overflowWrap: "anywhere" }}>
          {title}
        </Typography>
        <Stack direction="row" gap={0.5} flexWrap="wrap" sx={{ maxWidth: "100%" }}>
          {tags.map((tag) => <Chip key={tag} size="small" variant="outlined" label={tag} sx={{ maxWidth: "100%" }} />)}
        </Stack>
        <Typography variant="body2" color="text.secondary" sx={{
          display: "-webkit-box", WebkitLineClamp: taskOne ? 2 : 3,
          WebkitBoxOrient: "vertical", overflow: "hidden", overflowWrap: "anywhere",
        }}>{item.question}</Typography>
        <Button component={Link} variant="contained" size="small" sx={{ mt: "auto" }}
          to={`/writingtest/${item.id}`}>Viết bài này</Button>
      </Stack>
    </Paper>
  );
}

const previewFrame = {
  position: "relative",
  display: "grid",
  placeItems: "center",
  width: "100%",
  height: { xs: 148, sm: 152 },
  bgcolor: "#F1F5F9",
  borderBottom: 1,
  borderColor: "divider",
  p: 1.25,
};

function WritingThumbnail({ url, title }) {
  const dialogTitle = useId();
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const src = exerciseImageUrl(url?.trim());

  if (!src || failed) {
    return (
      <Box sx={previewFrame}>
        <Stack alignItems="center" gap={0.5} color="text.secondary">
          <ImageOutlinedIcon fontSize="small" />
          <Typography variant="caption">{failed ? "Không tải được ảnh đề" : "Chưa có ảnh đề"}</Typography>
        </Stack>
      </Box>
    );
  }

  return (
    <>
      <ButtonBase aria-label={`Phóng to ảnh đề ${title}`} onClick={() => setOpen(true)} sx={{
        ...previewFrame,
        "&:hover": { bgcolor: "#E7EFF7" },
        "&.Mui-focusVisible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: -3 },
      }}>
        <Box component="img" src={src} alt="" loading="lazy" decoding="async"
          onError={() => { setFailed(true); setOpen(false); }}
          sx={{ width: "100%", height: "100%", minHeight: 0, display: "block", objectFit: "contain" }} />
        <Box sx={{
          display: "grid", placeItems: "center", position: "absolute", right: 10, bottom: 10,
          width: 30, height: 30, borderRadius: 1.5, border: 1, borderColor: "divider",
          bgcolor: "background.paper", color: "text.primary",
        }}><ZoomInRoundedIcon fontSize="small" /></Box>
      </ButtonBase>
      {open && (
        <Dialog open onClose={() => setOpen(false)} maxWidth="md" fullWidth aria-labelledby={dialogTitle}>
          <DialogTitle id={dialogTitle} sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1 }}>
            <Box component="span" sx={{ overflowWrap: "anywhere" }}>{title}</Box>
            <IconButton aria-label="Đóng ảnh đề" onClick={() => setOpen(false)}><CloseRoundedIcon /></IconButton>
          </DialogTitle>
          <DialogContent dividers sx={{ display: "grid", placeItems: "center", p: { xs: 1, sm: 2 } }}>
            <Box component="img" src={src} alt={`Hình minh họa đề ${title}`}
              sx={{ display: "block", maxWidth: "100%", maxHeight: "68dvh", objectFit: "contain" }} />
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
