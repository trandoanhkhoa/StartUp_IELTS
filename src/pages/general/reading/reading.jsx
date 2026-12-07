import { MascotLoading } from "@/components/Mascot.jsx";
import { usePracticeProgress } from "../shared/PracticeProgress.jsx";
import { useEffect, useState } from "react";
import { PracticeCard, PracticeCatalogue, PracticeFilters, PracticeGrid } from "../shared/PracticeCatalogue.jsx";
import { Alert, Box, Button, MenuItem, Stack, TextField, Typography } from "@mui/material";
import userApi from "@/api/user_api/userApi.jsx";

const batchSize = 12;

export default function ReadingPage() {
  return <ReadingCatalogue />;
}

export function ReadingFullTestsPage() {
  return <ReadingCatalogue key="full" full />;
}

function ReadingCatalogue({ full = false }) {
  const progress = usePracticeProgress();
  const [tests, setTests] = useState(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [source, setSource] = useState("");
  const [book, setBook] = useState("");
  const [visibleCount, setVisibleCount] = useState(batchSize);

  useEffect(() => {
    const controller = new AbortController();
    userApi.getReadingTests(controller.signal).then(({ data }) => {
      if (!controller.signal.aborted) setTests(data);
    }).catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  }, [attempt]);

  const catalogue = full ? (tests ?? []).filter((test) => test.parts.length === 3) : (tests ?? []);
  const sources = new Set(catalogue.map((test) => test.source));
  const books = new Set(catalogue.filter((test) => !source || test.source === source).map((test) => test.book));
  const term = query.trim().toLocaleLowerCase();
  const groups = new Map();
  for (const test of catalogue) {
    if ((source && test.source !== source) || (book && test.book !== book)) continue;

    const entries = full ? [{ test }] : test.parts.map((part) => ({ test, part }));
    const matching = entries.filter(({ part }) => (
      [test.title, test.book, ...(part ? [part.title] : test.parts.map((item) => item.title))]
      .some((title) => title?.toLocaleLowerCase().includes(term))
    ));
    if (!matching.length) continue;

    const key = test.source + ":" + test.book;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(...matching);
  }

  const visibleGroups = [];
  let totalCount = 0;
  for (const [key, entries] of groups) {
    const remaining = visibleCount - totalCount;
    if (remaining > 0) visibleGroups.push([key, entries.slice(0, remaining)]);
    totalCount += entries.length;
  }

  return (
    <PracticeCatalogue skill="reading" full={full}>
      <PracticeFilters>
        <Stack direction={{ xs: "column", md: "row" }} spacing={1.5}>
          <TextField size="small" label="Tìm bài Reading" value={query} onChange={(event) => { setQuery(event.target.value); setVisibleCount(batchSize); }} fullWidth />
          <TextField select size="small" label="Nguồn đề" value={source} onChange={(event) => { setSource(event.target.value); setBook(""); setVisibleCount(batchSize); }} sx={{ minWidth: 180 }}>
            <MenuItem value="">Tất cả nguồn</MenuItem>
            {[...sources].map((name) => <MenuItem key={name} value={name}>{name}</MenuItem>)}
          </TextField>
          <TextField select size="small" label="Bộ sách" value={book} onChange={(event) => { setBook(event.target.value); setVisibleCount(batchSize); }} sx={{ minWidth: 205 }}>
            <MenuItem value="">Tất cả bộ sách</MenuItem>
            {[...books].map((name) => <MenuItem key={name} value={name}>{name}</MenuItem>)}
          </TextField>
        </Stack>
      </PracticeFilters>
      {error && <Alert severity="error" action={<Button onClick={() => { setError(false); setAttempt((value) => value + 1); }}>Thử lại</Button>}>Không tải được danh sách Reading.</Alert>}
      {!tests && !error && <MascotLoading label="Đang tải đề Reading…" />}
      {tests && !groups.size && <Typography color="text.secondary">Không tìm thấy bài Reading phù hợp.</Typography>}
      {visibleGroups.map(([key, entries]) => (
        <Box component="section" key={key} sx={{ mb: 3 }}>
          <Typography component="h2" variant="h6" fontWeight={800} sx={{ mb: 1.25 }}>{entries[0].test.book}</Typography>
          <PracticeGrid>
            {entries.map(({ test, part }) => (
              <PracticeCard key={part?.id ?? test.id} title={part?.title || test.title} source={test.source}
                label={part ? `Passage ${part.section}` : "3 passage"} details={`${part?.minutes ?? test.minutes} phút`}
                kind="reading" exerciseId={test.id} section={part?.section}
                status={progress("reading", test.id, part?.section)}
                to={`/reading-test/${test.id}${part ? `?part=${part.section}` : ""}`} />
            ))}
          </PracticeGrid>
        </Box>
      ))}
      {totalCount > visibleCount && (
        <Box sx={{ display: "flex", justifyContent: "center", mt: 3 }}>
          <Button variant="outlined" onClick={() => setVisibleCount((count) => count + batchSize)}>
            Hiện thêm
          </Button>
        </Box>
      )}
    </PracticeCatalogue>
  );
}
