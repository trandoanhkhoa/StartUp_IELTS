import { useEffect, useState } from "react";
import { Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, LinearProgress, Stack, TextField, Typography } from "@mui/material";
import ExpandMore from "@mui/icons-material/ExpandMore";
import api from "@/api/axiosClient";
import { writingTasks } from "./placementContent";

const pageSize = 10;

function Attempt({ name, phone, email, submittedAt, scores, suggestion, essays }) {
  const available = scores.filter(s => s.available);
  const sum = key => available.reduce((total, score) => total + score[key], 0);
  return (
    <Accordion>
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
        {scores.map(({ title, available, correct, total }, i) => (
          <Typography key={i}>{title} · {available ? correct + "/" + total : "Cần kiểm tra lại âm thanh"}</Typography>
        ))}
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
  const [query, setQuery] = useState({ search: "", page: 1 });
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get("/placement-tests", { params: query, signal: controller.signal });
        if (!controller.signal.aborted) setRows(data.map(row => ({ ...row, ...JSON.parse(row.report) })));
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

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
          <Box>{rows.slice(0, pageSize).map((row, i) => <Attempt key={i} {...row} />)}</Box>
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
