import { exerciseImageUrl } from "@/api/exerciseImageUrl.js";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Alert, Box, Button, Chip, Container, MenuItem, Paper, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import { useAuth } from "@/api/AuthContext.jsx";
import userApi from "@/api/user_api/userApi.jsx";
import { formatTime } from "@/pages/general/js/listeningMedia.js";
import usePracticeTimer from "@/pages/general/js/usePracticeTimer.js";

const taskNames = ["Task 1", "Task 2"];
const countWords = (text) => text.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)?.length ?? 0;

function PromptPicker({ task, selected, onPick }) {
  const [search, setSearch] = useState("");
  const [result, setResult] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    const id = window.setTimeout(() => {
      userApi.getallWritings({ page: 1, pageSize: 20, status: "visible", taskType: task, search: search.trim() }, controller.signal)
        .then(({ data }) => { if (!controller.signal.aborted) setResult(data); })
        .catch(() => { if (!controller.signal.aborted) setResult({ error: true }); });
    }, 200);
    return () => { window.clearTimeout(id); controller.abort(); };
  }, [task, search]);

  const items = result?.items ?? [];
  const choices = selected && !items.some((item) => item.id === selected.id) ? [selected, ...items] : items;
  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
      <Typography component="h2" fontWeight={800} sx={{ mb: 1 }}>{task}</Typography>
      <Stack spacing={1.25}>
        <TextField size="small" label={`Tìm đề ${task}`} value={search} onChange={(event) => { setSearch(event.target.value); setResult(null); }} />
        <TextField select size="small" label={`Chọn đề ${task}`} value={selected?.id ?? ""}
          onChange={(event) => onPick(choices.find((item) => item.id === event.target.value))}>
          <MenuItem value="" disabled>{result?.error ? "Không tải được đề" : !result ? "Đang tải…" : choices.length ? "Chọn đề" : "Không tìm thấy đề"}</MenuItem>
          {choices.map((item) => <MenuItem key={item.id} value={item.id} sx={{ whiteSpace: "normal" }}>{item.title}</MenuItem>)}
        </TextField>
      </Stack>
    </Paper>
  );
}

export default function WritingFullPage() {
  const { token, profile } = useAuth();
  const { state } = useLocation();
  const incoming = state?.writingFullDraft;
  const [first, setFirst] = useState(incoming?.prompts?.[0] ?? null);
  const [second, setSecond] = useState(incoming?.prompts?.[1] ?? null);
  const [ready, setReady] = useState(Boolean(first && second));
  const account = profile?.id ?? (token ? "account" : "guest");
  return (
    <Box component="main" sx={{ minHeight: "100dvh", bgcolor: "#F6F8FC", py: 3 }}>
      <Container maxWidth="xl">
        <Button component={Link} to="/writing">Kho đề Writing</Button>
        <Typography component="h1" variant="h4" fontWeight={850} sx={{ my: 1 }}>Writing trọn bộ</Typography>
        {ready ? <FullSession key={account} prompts={[first, second]} token={token} account={account} initialDraft={incoming?.draft} /> : (
          <>
            <Typography sx={{ mb: 2 }}>Ghép một đề Task 1 và một đề Task 2 để luyện trong 60 phút.</Typography>
            <Box sx={{ display: "grid", gridTemplateColumns: { md: "repeat(2, minmax(0, 1fr))" }, gap: 2 }}>
              <PromptPicker task="Task 1" selected={first} onPick={setFirst} />
              <PromptPicker task="Task 2" selected={second} onPick={setSecond} />
            </Box>
            <Button variant="contained" disabled={!first || !second} onClick={() => setReady(true)} sx={{ mt: 2 }}>Mở bộ đề</Button>
          </>
        )}
      </Container>
    </Box>
  );
}

function FullSession({ prompts, token, account, initialDraft }) {
  const draftKey = `writing-full:${account}:${prompts[0].id}:${prompts[1].id}`;
  const [draft, setDraft] = useState(() => {
    if (initialDraft) return initialDraft;
    try { return JSON.parse(localStorage.getItem(draftKey) ?? "null") ?? { essays: ["", ""], ids: [null, null] }; }
    catch { return { essays: ["", ""], ids: [null, null] }; }
  });
  const [index, setIndex] = useState(0);
  const [expired, setExpired] = useState(false);
  const timer = usePracticeTimer(60, () => setExpired(true));
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const [grades, setGrades] = useState(null);
  const [error, setError] = useState("");
  const part = prompts[index];
  const counts = draft.essays.map(countWords);
  const taskBands = grades?.map(({ result }) => {
    if (typeof result.rawBand === "number") return result.rawBand;
    const bands = ["task", "coherence", "lexical", "grammar"].map(key => result.criteria?.[key]?.band);
    return bands.every(Number.isFinite)
      ? bands.reduce((total, band) => total + band, 0) / bands.length
      : result.overall;
  });
  const overall = taskBands && Math.round((taskBands[0] + 2 * taskBands[1]) / 3 * 2) / 2;

  function updateDraft(next) {
    setDraft(next);
    try { localStorage.setItem(draftKey, JSON.stringify(next)); } catch { /* Keep the current draft in memory. */ }
  }

  async function submit() {
    if (inFlight.current || !token || !counts.every(Boolean)) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    const ids = draft.ids.map((id) => id ?? crypto.randomUUID());
    updateDraft({ ...draft, ids });
    try {
      const results = await Promise.allSettled(prompts.map((prompt, i) => userApi.gradeWritingAttempt({
        attemptId: ids[i], writingId: prompt.id, essay: draft.essays[i],
      }).then(({ data }) => data)));
      const failure = results.find((item) => item.status === "rejected");
      if (failure) setError(failure.reason.response?.data?.message ?? "Chưa chấm xong cả hai task. Hãy thử lại hoặc xem lịch sử.");
      else setGrades(results.map((item) => item.value));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <Stack spacing={2} sx={{ mt: 2 }}>
      <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center">
        <ToggleButtonGroup exclusive value={index} size="small" aria-label="Chọn task trong bộ đề"
          onChange={(_, value) => { if (value !== null) setIndex(value); }}>
          {taskNames.map((name, i) => <ToggleButton value={i} key={name}>{name}</ToggleButton>)}
        </ToggleButtonGroup>
        <Chip label={formatTime(timer.remaining)} aria-label="Thời gian còn lại" />
        <Chip variant="outlined" label={`${counts[index]} / ${index ? 250 : 150} từ`} />
        {!timer.started && <Button variant="contained" onClick={() => timer.start(60)}>Bắt đầu làm bài</Button>}
      </Stack>
      {expired && <Alert severity="info">Đã hết 60 phút. Bạn có thể nộp hai bản đã viết.</Alert>}
      <Box sx={{ display: "grid", gridTemplateColumns: { md: "minmax(0, 2fr) minmax(0, 3fr)" }, gap: 2 }}>
        <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
          <Typography component="h2" fontWeight={850}>{part.title}</Typography>
          <Typography sx={{ whiteSpace: "pre-wrap", my: 1 }}>{part.question}</Typography>
          {part.imageUrl && <Box component="img" src={exerciseImageUrl(part.imageUrl)} alt="Hình đề Task 1" sx={{ maxWidth: "100%", maxHeight: "52dvh" }} />}
        </Paper>
        <TextField fullWidth multiline minRows={15} label={`Bài viết ${taskNames[index]}`} value={draft.essays[index]} onChange={(event) => {
          updateDraft({ essays: draft.essays.map((value, i) => i === index ? event.target.value : value), ids: draft.ids.map((value, i) => i === index ? null : value) });
          setGrades(null);
        }} slotProps={{ htmlInput: { readOnly: !timer.started || expired || busy, maxLength: 15000 } }} />
      </Box>
      {error && <Alert severity="error">{error}</Alert>}
      <Stack direction="row" gap={1} flexWrap="wrap">
        {token ? <Button variant="contained" disabled={!timer.started || !counts.every(Boolean) || busy || !!grades} onClick={submit}>{busy ? "Đang chấm…" : "Nộp hai task"}</Button>
           : <Button component={Link} to="/login" variant="contained" state={{
            from: { pathname: "/writing-full" }, writingFullDraft: { prompts, draft },
          }}>Đăng nhập để chấm bài</Button>}
        <Button component={Link} to="/history">Lịch sử Writing</Button>
      </Stack>
      {grades && (
        <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
          <Typography component="h2" fontWeight={850}>Band Writing ước lượng {overall.toFixed(1)}</Typography>
          <Stack direction="row" gap={1} flexWrap="wrap">
            {grades.map((grade, i) => <Button key={grade.id} component={Link} to={`/writing-result/${grade.id}`}>{taskNames[i]} · {grade.result.overall.toFixed(1)}</Button>)}
          </Stack>
        </Paper>
      )}
    </Stack>
  );
}

