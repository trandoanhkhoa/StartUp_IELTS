import { exerciseImageUrl } from "@/api/exerciseImageUrl.js";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  Alert, AppBar, Box, Button, Chip, Container, Dialog, DialogActions, DialogContent, DialogTitle,
  MenuItem, Paper, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography,
} from "@mui/material";
import { useAuth } from "@/api/AuthContext.jsx";
import userApi from "@/api/user_api/userApi.jsx";
import { formatTime } from "@/pages/general/js/listeningMedia.js";
import usePracticeTimer, { isValidPracticeMinutes } from "@/pages/general/js/usePracticeTimer.js";
import { PracticeTimeDialog, PracticeTimeField } from "@/pages/general/shared/PracticeTimeControls.jsx";

const guidance = {
  "Task 1": [
    ["Đọc hình", "Xác định đối tượng, các mốc thời gian, đơn vị hoặc các giai đoạn được mô tả."],
    ["Viết mở bài và overview", "Diễn giải yêu cầu và nêu xu hướng, khác biệt hoặc thay đổi nổi bật nhất."],
    ["Chọn chi tiết", "Nhóm thông tin vào các đoạn. Đối chiếu lại số liệu, thứ tự các bước và vị trí trước khi nộp."],
  ],
  "Task 2": [
    ["Phân tích đề", "Tách các vế cần trả lời và xác định quan điểm bạn sẽ bảo vệ."],
    ["Phát triển luận điểm", "Mỗi luận điểm cần có lý do và ví dụ hoặc bằng chứng phù hợp với đề."],
    ["Rà soát kết luận", "Đọc lại từng vế đề và kiểm tra lập trường ở mở bài, thân bài và kết luận."],
  ],
};
const names = (task) => ({
  task: task === "Task 1" ? "Task Achievement" : "Task Response",
  coherence: "Coherence & Cohesion", lexical: "Lexical Resource", grammar: "Grammatical Range & Accuracy",
});

function readDraft(key) {
  try { return JSON.parse(localStorage.getItem(key) ?? "{}"); } catch { return {}; }
}

export default function WritingTestPage() {
  const { id } = useParams();
  const { state } = useLocation();
  const { token, profile } = useAuth();
  const [freeTask, setFreeTask] = useState(() => state?.writingDraft?.taskType === "Task 1" ? "Task 1" : "Task 2");
  const [result, setResult] = useState(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    userApi.getWritingById(id, controller.signal).then(({ data }) => {
      if (!controller.signal.aborted) setResult({ id, data });
    }).catch((error) => {
      if (!controller.signal.aborted) setResult({ id, error: error.response?.status === 404 ? "Không tìm thấy đề Writing." : "Không tải được đề Writing." });
    });
    return () => controller.abort();
  }, [id, retry]);

  if (id && (!result || result.id !== id || result.error)) {
    return <Container maxWidth="sm" sx={{ py: 5 }}>
      {result?.id === id && result.error
        ? <Alert severity="error" action={<Button onClick={() => { setResult(null); setRetry((value) => value + 1); }}>Thử lại</Button>}>{result.error}</Alert>
        : <Typography role="status">Đang tải đề Writing…</Typography>}
      <Button component={Link} to="/writing">Kho đề Writing</Button>
    </Container>;
  }

  const prompt = id ? result.data : null;
  const task = prompt?.taskType ?? freeTask;
  const draftKey = `ielts-writing:${profile?.id ?? (token ? "account" : "guest")}:${id ?? task}`;
  return <WritingWorkspace key={draftKey} draftKey={draftKey} task={task} prompt={prompt} token={token}
    freeTaskChange={id ? undefined : setFreeTask} initialDraft={state?.writingDraft} />;
}

function WritingWorkspace({ draftKey, task, prompt, token, freeTaskChange, initialDraft }) {
  const navigate = useNavigate();
  const cached = useRef(null);
  if (cached.current === null) cached.current = initialDraft ?? readDraft(draftKey);
  const [essay, setEssay] = useState(cached.current.essay ?? "");
  const [question, setQuestion] = useState(prompt?.question ?? cached.current.prompt ?? "");
  const [duration, setDuration] = useState(null);
  const [expired, setExpired] = useState(false);
  const timer = usePracticeTimer(task === "Task 1" ? 20 : 40, () => setExpired(true));
  const [timerOpen, setTimerOpen] = useState(false);
  const [imageOpen, setImageOpen] = useState(false);
  const [mode, setMode] = useState("practice");
  const [step, setStep] = useState(0);
  const [grading, setGrading] = useState(false);
  const [failure, setFailure] = useState("");
  const [savedAttempt, setSavedAttempt] = useState(null);
  const attempt = useRef(cached.current.attemptId ?? null);
  const busy = useRef(false);
  const minutes = duration ?? String(timer.minutes);
  const minimum = task === "Task 1" ? 150 : 250;
  const wordCount = essay.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)?.length ?? 0;

  function saveDraft(text, currentQuestion, attemptId = null) {
    try { localStorage.setItem(draftKey, JSON.stringify({ essay: text, prompt: currentQuestion, attemptId })); }
    catch { /* The current page still retains the draft if browser storage is unavailable. */ }
  }

  async function grade() {
    if (!wordCount || !question.trim() || busy.current || !token) return;
    const attemptId = attempt.current ?? crypto.randomUUID();
    attempt.current = attemptId;
    saveDraft(essay, question, attemptId);
    busy.current = true;
    setGrading(true);
    setFailure("");
    setSavedAttempt(null);
    try {
      const { data } = await userApi.gradeWritingAttempt({ attemptId, writingId: prompt?.id, taskType: task, prompt: question, essay });
      navigate(`/writing-result/${data.id}`);
    } catch (error) {
      setFailure(error.response?.data?.message ?? "Không chấm được bài. Bạn có thể thử lại với bản nháp hiện tại.");
      setSavedAttempt(error.response?.data?.attemptId ?? null);
    } finally {
      busy.current = false;
      setGrading(false);
    }
  }

  return (
    <Box sx={{ bgcolor: "#F6F8FC", minHeight: "100dvh" }}>
      <AppBar position="sticky" color="inherit" elevation={0} sx={{ borderBottom: "1px solid #E2E8F0" }}>
        <Container maxWidth="xl">
          <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1} flexWrap="wrap" sx={{ py: 1 }}>
            <Stack direction="row" alignItems="center" gap={1}>
              <Button component={Link} to="/writing">Kho đề</Button>
              <Typography component="h1" fontWeight={850}>IELTS Writing · {task}</Typography>
            </Stack>
            <Stack direction="row" gap={1} alignItems="center">
              <Button variant="outlined" disabled={!timer.started || expired} onClick={() => setTimerOpen(true)}
                aria-label={`Chỉnh thời gian, còn ${formatTime(timer.remaining)}`} sx={{ fontVariantNumeric: "tabular-nums" }}>{formatTime(timer.remaining)}</Button>
              <Chip label={`${wordCount} / ${minimum} từ`} color={wordCount >= minimum ? "success" : "default"} />
            </Stack>
          </Stack>
        </Container>
      </AppBar>
      <Container maxWidth="xl" sx={{ py: 2.5 }}>
        <Box sx={{ display: "grid", gridTemplateColumns: { md: "minmax(0, 2fr) minmax(0, 3fr)" }, gap: 2 }}>
          <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, minWidth: 0 }}>
            {freeTaskChange && !timer.started && <TextField select size="small" label="Task" value={task}
              onChange={(event) => freeTaskChange(event.target.value)} sx={{ minWidth: 130, mb: 1.5 }}>
              <MenuItem value="Task 1">Task 1</MenuItem><MenuItem value="Task 2">Task 2</MenuItem>
            </TextField>}
            <Typography component="h2" fontWeight={850}>{prompt?.title || "Đề bài"}</Typography>
            {prompt ? <Typography sx={{ whiteSpace: "pre-wrap", my: 1 }}>{question}</Typography> :
              <TextField fullWidth multiline minRows={3} label="Nhập đề bài" value={question} disabled={expired || grading}
                onChange={(event) => { setQuestion(event.target.value); attempt.current = null; saveDraft(essay, event.target.value); }} sx={{ my: 1 }} />}
            {prompt?.imageUrl && <>
              <Button onClick={() => setImageOpen(true)} aria-label="Phóng to hình đề" sx={{ p: 0, width: "100%" }}>
                <Box component="img" src={exerciseImageUrl(prompt.imageUrl)} alt="Hình đề Task 1" sx={{ display: "block", maxWidth: "100%", maxHeight: "52dvh", objectFit: "contain" }} />
              </Button>
              <Dialog open={imageOpen} onClose={() => setImageOpen(false)} maxWidth="lg">
                <DialogTitle>Hình đề Task 1</DialogTitle>
                <DialogContent><Box component="img" alt="Hình đề Task 1" src={exerciseImageUrl(prompt.imageUrl)} sx={{ maxWidth: "100%", maxHeight: "76dvh" }} /></DialogContent>
                <DialogActions><Button onClick={() => setImageOpen(false)}>Đóng</Button></DialogActions>
              </Dialog>
            </>}
            <Alert severity="info" sx={{ mt: 1 }}>Viết ít nhất {minimum} từ.</Alert>
          </Paper>
          <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, minWidth: 0 }}>
            <ToggleButtonGroup size="small" exclusive value={mode} aria-label="Chế độ viết"
              onChange={(_, value) => { if (value) setMode(value); }} sx={{ mb: 1.5 }}>
              <ToggleButton value="practice">Tự viết</ToggleButton><ToggleButton value="guided">Hướng dẫn từng bước</ToggleButton>
            </ToggleButtonGroup>
            {mode === "guided" && (
              <Paper variant="outlined" sx={{ p: 1.25, mb: 1.5, bgcolor: "#F0F9FF" }}>
                <Typography fontWeight={800}>{guidance[task][step][0]}</Typography>
                <Typography variant="body2">{guidance[task][step][1]}</Typography>
                <Stack direction="row" spacing={1}>
                  <Button size="small" disabled={!step} onClick={() => setStep((value) => value - 1)}>Bước trước</Button>
                  <Button size="small" disabled={step === guidance[task].length - 1} onClick={() => setStep((value) => value + 1)}>Tiếp theo</Button>
                </Stack>
              </Paper>
            )}
            {!timer.started ? (
              <Box sx={{ maxWidth: 330, mb: 1.5 }}>
                <PracticeTimeField value={minutes} onChange={setDuration} />
                <Button variant="contained" sx={{ mt: 1 }} disabled={!isValidPracticeMinutes(minutes)}
                  onClick={() => timer.start(minutes)}>Bắt đầu làm bài</Button>
              </Box>
            ) : expired && <Alert severity="info" sx={{ mb: 1.5 }}>Đã hết giờ. Bạn vẫn có thể nộp bản đã viết.</Alert>}
            <TextField fullWidth multiline minRows={14} label="Bài viết" value={essay}
              onChange={(event) => {
                setEssay(event.target.value);
                attempt.current = null;
                saveDraft(event.target.value, question);
              }}
              slotProps={{ htmlInput: { maxLength: 15000, readOnly: !timer.started || expired || grading, spellCheck: false } }} />
            {wordCount > 0 && wordCount < minimum && <Typography variant="caption" color="warning.dark">Bài còn thiếu {minimum - wordCount} từ so với yêu cầu IELTS.</Typography>}
            {failure && <Alert severity="error" sx={{ mt: 1.25 }} action={savedAttempt ? <Button component={Link} to={`/writing-result/${savedAttempt}`}>Xem bài đã lưu</Button> : undefined}>{failure}</Alert>}
            <Stack direction="row" gap={1} flexWrap="wrap" sx={{ mt: 1.5 }}>
              {token
                ? <Button variant="contained" disabled={!timer.started || !wordCount || !question.trim() || grading}
                    onClick={grade}>{grading ? "Đang chấm…" : "Nộp và chấm bài"}</Button>
                 : <Button component={Link} to="/login" variant="contained" state={{
                    from: { pathname: prompt ? `/writingtest/${prompt.id}` : "/writingtest" },
                    writingDraft: { essay, prompt: question, taskType: task },
                  }}>Đăng nhập để chấm bài</Button>}
              <Button component={Link} to="/history">Lịch sử Writing</Button>
            </Stack>
          </Paper>
        </Box>
      </Container>
      {timerOpen && timer.remaining > 0 && <PracticeTimeDialog minutes={timer.minutes} onExtend={timer.extend} onClose={() => setTimerOpen(false)} />}
    </Box>
  );
}

export function WritingResultPage() {
  const { id } = useParams();
  const [loaded, setLoaded] = useState(null);
  const [selected, setSelected] = useState(null);
  const quoteRef = useRef(null);
  useEffect(() => {
    if (selected) quoteRef.current?.scrollIntoView({ block: "center" });
  }, [selected]);
  useEffect(() => {
    const controller = new AbortController();
    userApi.getWritingAttempt(id, controller.signal).then(({ data }) => {
      if (!controller.signal.aborted) setLoaded({ id, data });
    }).catch((error) => {
      if (!controller.signal.aborted) setLoaded({ id, error: error.response?.status === 401 ? "Hãy đăng nhập để xem kết quả." : "Không tải được kết quả Writing." });
    });
    return () => controller.abort();
  }, [id]);

  if (!loaded || loaded.id !== id || loaded.error) return <Container maxWidth="sm" sx={{ py: 4 }}>
    {loaded?.id === id && loaded.error ? <Alert severity="error">{loaded.error}</Alert> : <Typography role="status">Đang tải kết quả…</Typography>}
    <Button component={Link} to="/history">Lịch sử Writing</Button>
  </Container>;

  const data = loaded.data;
  const result = data.result;
  const labels = names(data.taskType);
  const correction = selected?.id === id ? selected.item : null;
  const retryPath = data.writingId ? `/writingtest/${data.writingId}` : "/writingtest";
  return (
    <Box sx={{ minHeight: "100dvh", bgcolor: "#F6F8FC" }}>
      <Container maxWidth="xl" sx={{ py: 3 }}>
        <Stack direction="row" gap={1} flexWrap="wrap" sx={{ mb: 2 }}>
          <Button component={Link} to="/writing">Kho đề</Button>
          <Button component={Link} to="/history">Lịch sử Writing</Button>
          <Button component={Link} to={retryPath} state={{ writingDraft: {
            essay: data.essay, prompt: data.prompt, taskType: data.taskType, attemptId: result ? undefined : data.id,
          } }}>{result ? "Viết lại" : "Thử chấm lại"}</Button>
        </Stack>
        <Typography component="h1" variant="h5" fontWeight={850} sx={{ mb: 1 }}>{data.title}</Typography>
        <Chip label={`${data.taskType} · ${data.wordCount} từ`} sx={{ mb: 2 }} />
        {result && <Chip color="primary" label={`Band ước lượng ${result.overall.toFixed(1)}`} sx={{ ml: 1, mb: 2 }} />}
        {!result && <Alert severity="info" sx={{ mb: 2 }}>{data.status === "grading" ? "Bài đang được chấm." : "Bài đã lưu và chưa có điểm."}</Alert>}
        {result?.evidence === "reference" && <Alert severity="info" sx={{ mb: 2 }}>Task 1 được đối chiếu với dữ liệu mô tả của hình đề.</Alert>}
        <Box sx={{ display: "grid", gridTemplateColumns: { md: "repeat(2, minmax(0, 1fr))" }, gap: 2 }}>
          <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, minWidth: 0 }}>
            <Typography component="h2" fontWeight={800}>Đề bài</Typography>
            <Typography sx={{ whiteSpace: "pre-wrap", mb: 1 }}>{data.prompt}</Typography>
            {data.imageUrl && <Box component="img" src={exerciseImageUrl(data.imageUrl)} alt="Hình đề Task 1" sx={{ display: "block", maxWidth: "100%", maxHeight: "42dvh", mb: 2 }} />}
            <Typography component="h2" fontWeight={800}>Bài viết</Typography>
            <Typography sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }} component="p">
              {correction ? <>
                {data.essay.slice(0, correction.offset)}
                <Box ref={quoteRef} component="mark" sx={{ bgcolor: "#FFEB3B" }}>{correction.quote}</Box>
                {data.essay.slice(correction.offset + correction.quote.length)}
              </> : data.essay}
            </Typography>
          </Paper>
          {result && <Stack spacing={1.25}>
            {result.priorities?.length > 0 && <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
              <Typography component="h2" fontWeight={800}>Ưu tiên khi viết lại</Typography>
              <Box component="ol" sx={{ mt: 0.75, mb: 0, pl: 3, listStyleType: "decimal" }}>
                {result.priorities.map((priority) => (
                  <Typography key={priority} component="li" variant="body2" sx={{ mb: 0.5 }}>
                    {priority}
                  </Typography>
                ))}
              </Box>
            </Paper>}
            {Object.entries(result.criteria).map(([key, criterion]) => (
              <Paper key={key} variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
                  <Typography component="h2" fontWeight={800}>{labels[key]}</Typography><Chip size="small" label={criterion.band.toFixed(1)} />
                </Stack>
                <Typography variant="body2" sx={{ mt: 0.75 }}>{criterion.feedback}</Typography>
                {criterion.quote && <Typography component="blockquote" variant="body2" color="text.secondary" sx={{
                  m: 0, mt: 1, pl: 1.25, borderLeft: "2px solid", borderColor: "divider", overflowWrap: "anywhere",
                }}>
                  {criterion.quote}
                </Typography>}
                {criterion.needsReview && <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.75 }}>
                  Cần xem lại tiêu chí này vì chưa có trích dẫn được xác thực.
                </Typography>}
              </Paper>
            ))}
            {result.calibrationFeedback && <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
              <Typography component="h2" fontWeight={800}>Đối chiếu với mẫu tham chiếu</Typography>
              <Typography variant="body2" sx={{ mt: 0.75 }}>{result.calibrationFeedback}</Typography>
            </Paper>}
            {!!result.corrections.length && <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
              <Typography component="h2" fontWeight={800}>Gợi ý sửa bài</Typography>
              {result.corrections.map((item, index) => <Box key={index} sx={{ mt: 1 }}>
                <Button size="small" onClick={() => setSelected({ id, item })} sx={{ textTransform: "none", textAlign: "left" }}>{item.quote}</Button>
                <Typography variant="body2" fontWeight={700}>{item.suggestion}</Typography>
                {item.explanation && <Typography variant="body2" color="text.secondary">{item.explanation}</Typography>}
              </Box>)}
            </Paper>}
          </Stack>}
        </Box>
      </Container>
    </Box>
  );
}

