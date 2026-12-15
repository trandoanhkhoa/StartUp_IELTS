import { useEffect, useState } from "react";
import { Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, LinearProgress, Stack, TextField, Typography } from "@mui/material";
import { Link, useSearchParams } from "react-router-dom";
import { sections } from "./placementSections";
import ExpandMore from "@mui/icons-material/ExpandMore";
import api from "@/api/axiosClient";
import { writingTasks } from "./placementContent";

const pageSize = 10;

function AnswerReview({ answers }) {
  if (!answers) return <Alert severity="info" sx={{ mt: 2 }}>Bài này chưa lưu câu trả lời trắc nghiệm.</Alert>;
  return sections.map(({ title, groups }) => groups && (
    <Box key={title} mt={3}>
      <Typography variant="h6">{title}</Typography>
      {groups.map(group => (
        <Stack key={group.title} gap={1} mt={2}>
          <Typography fontWeight={700}>{group.title}</Typography>
          {group.audio && <audio controls preload="none" style={{ maxWidth: "100%" }} src={import.meta.env.BASE_URL + "placement/" + group.audio} />}
          {group.passage?.map(text => <Typography key={text}>{text}</Typography>)}
          {group.questions.map(([prompt, options, correct], index) => (
            <Box key={prompt} sx={{ p: 2, bgcolor: "action.hover", borderRadius: 2 }}>
              <Typography fontWeight={600}>{index + 1}. {prompt}</Typography>
              {options.map((option, i) => (
                <Typography key={i} color={i === correct ? "success.main" : i === answers[prompt] ? "error.main" : "text.secondary"}>
                  {String.fromCharCode(65 + i)}. {option}
                  {i === answers[prompt] && " · Học viên chọn"}
                  {i === correct && " · Đáp án đúng"}
                </Typography>
              ))}
              {answers[prompt] == null && <Typography>Bỏ trống</Typography>}
            </Box>
          ))}
        </Stack>
      ))}
    </Box>
  ));
}

function Attempt({ id, detail, answers, name, phone, email, submittedAt, scores, suggestion, essays }) {
  const available = scores.filter(s => s.available);
  const sum = key => available.reduce((total, score) => total + score[key], 0);
  return (
    <Accordion defaultExpanded={detail}>
      <AccordionSummary expandIcon={<ExpandMore />}>
        <Box sx={{ flex: 1, overflowWrap: "anywhere" }}>
          <Typography fontWeight={700}>{name}</Typography>
          <Typography variant="body2" color="text.secondary">{new Date(submittedAt).toLocaleString("vi-VN")}</Typography>
        </Box>
        <Box sx={{ textAlign: "right", mx: 2, maxWidth: "48%", overflowWrap: "anywhere" }}>
          <Typography fontWeight={700} color="primary">{sum("correct")}/{sum("total")}</Typography>
          <Typography variant="body2">{suggestion}</Typography>
        </Box>
      </AccordionSummary>
      <AccordionDetails sx={{ overflowWrap: "anywhere" }}>
        <Box mb={2}>
          <Typography>Số điện thoại · {phone || "Chưa cung cấp"}</Typography>
          <Typography>Email · {email || "Chưa cung cấp"}</Typography>
        </Box>
        {!detail && id && (
          <Button component={Link} to={"?attempt=" + id} variant="contained" sx={{ mb: 2 }}>Xem toàn bộ bài làm</Button>
        )}
        {scores.map(({ title, available, correct, total }, i) => (
          <Typography key={i}>{title} · {available ? correct + "/" + total : "Cần kiểm tra lại âm thanh"}</Typography>
        ))}
        {detail && <AnswerReview answers={answers} />}
        {writingTasks.map(({ id, title, prompt, data }) => (
          <Box key={id} mt={3}>
            <Typography fontWeight={700}>{title}</Typography>
            <Typography color="text.secondary">{prompt}</Typography>
            {data && <Typography sx={{ whiteSpace: "pre-line" }}>{"Mode | 2015 | 2025\n" + data.map(([mode, a, b]) => `${mode} | ${a}% | ${b}%`).join("\n")}</Typography>}
            <Typography sx={{ whiteSpace: "pre-wrap", mt: 1 }}>{essays[id]?.trim() || "Bài viết bỏ trống."}</Typography>
          </Box>
        ))}
      </AccordionDetails>
    </Accordion>
  );
}

export default function PlacementResults() {
  const [params] = useSearchParams();
  return <Results key={params.get("attempt") || "list"} />;
}

function Results() {
  const [params] = useSearchParams();
  const attempt = params.get("attempt");
  const [query, setQuery] = useState({ search: "", page: 1 });
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get(attempt ? "/placement-tests/" + encodeURIComponent(attempt) : "/placement-tests", {
          params: attempt ? undefined : query, signal: controller.signal,
        });
        if (!controller.signal.aborted) setRows((attempt ? [data] : data).map(row => ({ ...row, ...JSON.parse(row.report) })));
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, attempt]);

  if (attempt) {
    const row = rows?.find(item => item.id === attempt);
    return (
      <Stack gap={2} sx={{ maxWidth: 980, mx: "auto", p: 2 }}>
        <Button component={Link} to="." sx={{ alignSelf: "start" }}>← Danh sách bài nộp</Button>
        <Typography variant="h5" fontWeight={800}>Chi tiết bài kiểm tra đầu vào</Typography>
        {error ? <Alert severity="error">Không tải được bài làm.</Alert> :
          row ? <Attempt key={row.id} {...row} detail /> : <LinearProgress />}
      </Stack>
    );
  }

  function load(search, page) {
    setRows(null);
    setError(false);
    setQuery({ search, page });
  }

  return (
    <Stack gap={2} sx={{ maxWidth: 980, mx: "auto", p: { xs: 2, md: 4 } }}>
      <Typography variant="h5" fontWeight={800}>Kết quả kiểm tra đầu vào</Typography>
      <Typography color="text.secondary">Chọn một lượt nộp để xem điểm từng phần và bài viết. Họ tên do học viên tự nhập.</Typography>
      <TextField size="small" label="Tìm theo họ tên" placeholder="Ví dụ Vy Nguyen" helperText="Tìm trong tất cả bài nộp, không cần gõ dấu hoặc đúng thứ tự họ tên." value={query.search} onChange={e => load(e.target.value, 1)} />
      <Typography variant="subtitle1" fontWeight={700}>
        {query.search.trim() ? "Kết quả tìm kiếm · Mới nhất trước" : query.page === 1 ? "10 bài nộp gần nhất" : "Bài nộp trước đó"}
      </Typography>
      {error ? (
        <Alert severity="error" action={<Button onClick={() => load(query.search, query.page)}>Thử lại</Button>}>Không tải được kết quả.</Alert>
      ) : !rows ? <LinearProgress /> : (
        <>
          {!rows.length && <Alert severity="info">{query.search.trim() ? "Không tìm thấy bài nộp phù hợp." : "Chưa có bài nộp."}</Alert>}
          <Box>{rows.slice(0, pageSize).map((row, i) => <Attempt key={row.id || i} {...row} />)}</Box>
          {(query.page > 1 || rows.length > pageSize) && (
            <Stack direction="row" alignItems="center" justifyContent="center" gap={2}>
              <Button disabled={query.page === 1} onClick={() => load(query.search, query.page - 1)}>Trước</Button>
              Trang {query.page}
              <Button disabled={rows.length <= pageSize} onClick={() => load(query.search, query.page + 1)}>Sau</Button>
            </Stack>
          )}
        </>
      )}
    </Stack>
  );
}
