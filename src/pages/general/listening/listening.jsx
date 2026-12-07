import { MascotLoading } from "@/components/Mascot.jsx";
import { usePracticeProgress } from "../shared/PracticeProgress.jsx";
import { useEffect, useState } from "react";
import { PracticeCard, PracticeCatalogue, PracticeFilters, PracticeGrid } from "../shared/PracticeCatalogue.jsx";
import {
  Alert, Box, Button, MenuItem, Stack,
  TextField, ToggleButton, ToggleButtonGroup, Typography,
} from "@mui/material";
import userApi from "@/api/user_api/userApi.jsx";

const batchSize = 12;

export default function ListeningPage() {
  const progress = usePracticeProgress();
  const [parts, setParts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [section, setSection] = useState("all");
  const [source, setSource] = useState("all");
  const [sort, setSort] = useState("default");
  const [visibleCount, setVisibleCount] = useState(batchSize);

  useEffect(() => {
    const controller = new AbortController();
    userApi.getListeningAllParts(controller.signal)
      .then(({ data }) => {
      if (!controller.signal.aborted) setParts(data);
      })
      .catch(() => {
      if (!controller.signal.aborted) setError(true);
      })
      .finally(() => {
      if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [attempt]);

  const sources = [...new Set(parts.map((part) => part.source).filter(Boolean))].sort();
  const term = query.trim().toLocaleLowerCase();
  const results = parts.filter((part) =>
    (!term || [part.title, part.source].filter(Boolean).some((value) => value.toLocaleLowerCase().includes(term))) &&
    (section === "all" || String(part.section) === section) &&
    (source === "all" || part.source === source),
  );
  if (sort === "title") results.sort((a, b) => (a.title ?? "").localeCompare(b.title ?? ""));

  function resetFilters() {
    setQuery("");
    setSection("all");
    setSource("all");
    setSort("default");
    setVisibleCount(batchSize);
  }

  return (
    <PracticeCatalogue skill="listening">
      <PracticeFilters>
        <Stack direction={{ xs: "column", md: "row" }} spacing={1.5}>
          <TextField
            size="small" label="Tìm bài Listening" value={query} fullWidth
            onChange={(event) => { setQuery(event.target.value); setVisibleCount(batchSize); }}
          />
          {sources.length > 0 && (
            <TextField
              select size="small" label="Nguồn đề" value={source} sx={{ minWidth: 160 }}
              onChange={(event) => { setSource(event.target.value); setVisibleCount(batchSize); }}
            >
              <MenuItem value="all">Tất cả nguồn</MenuItem>
              {sources.map((name) => <MenuItem key={name} value={name}>{name}</MenuItem>)}
            </TextField>
          )}
          <TextField
            select size="small" label="Sắp xếp" value={sort} sx={{ minWidth: 140 }}
            onChange={(event) => { setSort(event.target.value); setVisibleCount(batchSize); }}
          >
            <MenuItem value="default">Mặc định</MenuItem>
            <MenuItem value="title">Theo tên</MenuItem>
          </TextField>
        </Stack>
        <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1} sx={{ mt: 2 }}>
          <ToggleButtonGroup
            size="small" exclusive value={section} aria-label="Phần thi"
            onChange={(_, value) => {
              if (value === null) return;
              setSection(value);
              setVisibleCount(batchSize);
            }}
          >
            <ToggleButton value="all">Tất cả</ToggleButton>
            {[1, 2, 3, 4].map((number) => (
              <ToggleButton key={number} value={String(number)}>Part {number}</ToggleButton>
            ))}
          </ToggleButtonGroup>
          <Button size="small" onClick={resetFilters}>Xóa bộ lọc</Button>
        </Stack>
      </PracticeFilters>

      {loading && <MascotLoading label="Đang tải bài nghe…" />}
      {error && (
        <Alert severity="error" action={
          <Button color="inherit" onClick={() => {
            setError(false);
            setLoading(true);
            setAttempt((previous) => previous + 1);
          }}>Thử lại</Button>
        }>Không tải được danh sách bài nghe.</Alert>
      )}
      {!loading && !error && (
        <>
          <Typography component="h2" variant="h6" fontWeight={800} sx={{ mb: 1.5 }}>
            Bài luyện ({results.length})
          </Typography>
          {!results.length && <Typography color="text.secondary">Không tìm thấy bài nghe phù hợp.</Typography>}
          <PracticeGrid>
            {results.slice(0, visibleCount).map((part) => (
              <PracticeCard key={part.id} title={part.title || "Listening"} source={part.source}
                label={part.section ? `Part ${part.section}` : null}
                description={part.questionTypes?.map((type) => type.replaceAll("_", " ").toLowerCase()).join(" · ")}
                details={[part.questionCount > 0 && `${part.questionCount} câu`, part.duration > 0 && `${part.duration} phút`].filter(Boolean).join(" · ")}
                kind="listening" exerciseId={part.id} status={progress("listening", part.id)}
                to={`/listening-test/${part.id}`} />
            ))}
          </PracticeGrid>
          {results.length > visibleCount && (
            <Box sx={{ display: "flex", justifyContent: "center", mt: 3 }}>
              <Button variant="outlined" onClick={() => setVisibleCount((count) => count + batchSize)}>
                Hiện thêm
              </Button>
            </Box>
          )}
        </>
      )}
    </PracticeCatalogue>
  );
}
