import { MascotLoading } from "@/components/Mascot.jsx";
import { useState } from "react";
import { Alert, Box, Button, TextField, Typography } from "@mui/material";
import { PracticeCard, PracticeCatalogue, PracticeFilters, PracticeGrid } from "../shared/PracticeCatalogue.jsx";
import { usePracticeProgress } from "../shared/PracticeProgress.jsx";
import { fullListeningMinutes, useFullListeningTests } from "../js/listeningFullTests.js";

const batchSize = 12;

export default function ListeningFullTests() {
  const progress = usePracticeProgress();
  const { tests, error, retry } = useFullListeningTests();
  const [query, setQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(batchSize);
  const term = query.trim().toLocaleLowerCase();
  const results = tests?.filter((test) =>
    [test.title, test.source].some((value) => value?.toLocaleLowerCase().includes(term)),
  );

  return (
    <PracticeCatalogue skill="listening" full>
      <PracticeFilters>
        <TextField size="small" label="Tìm bài Listening" value={query} fullWidth
          onChange={(event) => { setQuery(event.target.value); setVisibleCount(batchSize); }} />
      </PracticeFilters>
      {error && <Alert severity="error" action={<Button onClick={retry}>Thử lại</Button>}>Không tải được danh sách bộ đề.</Alert>}
      {!tests && !error && <MascotLoading label="Đang tải bộ đề…" />}
      {results?.length === 0 && (
        <Typography color="text.secondary">{tests.length ? "Không tìm thấy bộ đề phù hợp." : "Chưa có bộ đề đủ 4 part."}</Typography>
      )}
      {!!results?.length && <Typography component="h2" variant="h6" fontWeight={800} sx={{ mb: 1.5 }}>Bài luyện ({results.length})</Typography>}
      <PracticeGrid>
        {results?.slice(0, visibleCount).map((test) => (
          <PracticeCard key={test.id} title={test.title} source={test.source} label="4 part"
            details={`${fullListeningMinutes} phút`} kind="listening-full" exerciseId={test.id}
            status={progress("listening-full", test.id)} to={`/listening-full-test/${test.id}`} />
        ))}
      </PracticeGrid>
      {results?.length > visibleCount && (
        <Box sx={{ display: "flex", justifyContent: "center", mt: 3 }}>
          <Button variant="outlined" onClick={() => setVisibleCount((count) => count + batchSize)}>Hiện thêm</Button>
        </Box>
      )}
    </PracticeCatalogue>
  );
}
