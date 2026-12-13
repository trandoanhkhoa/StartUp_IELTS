import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Alert, Box, Button, Chip, Container, Paper, Stack, Typography } from "@mui/material";
import { useAuth } from "@/api/AuthContext.jsx";
import { practiceReviewPath, studentPracticeApi } from "@/api/user_api/studentPracticeApi.js";
import { getFullListeningTests } from "../general/js/listeningFullTests.js";
import { practiceScoreLabel, prepareParts, scoreListening, scoreReading } from "../general/shared/practiceScore.js";
import userApi from "@/api/user_api/userApi.jsx";

const skills = { reading: "Reading", listening: "Listening", "listening-full": "Listening trọn bộ", dictation: "Dictation" };

function historyReviewPath(item) {
  const path = practiceReviewPath(item);
  if (item.kind === "dictation") return path;
  return `${path}${path.includes("?") ? "&" : "?"}attempt=${item.id}`;
}

function HistoryList({ title, data, children }) {
  return (
    <Stack spacing={1}>
      <Typography component="h2" variant="h5" fontWeight={800}>{title}</Typography>
      {!data && <Typography role="status">Đang tải bài đã nộp…</Typography>}
      {data?.error && <Alert severity="error">Không tải được lịch sử.</Alert>}
      {data?.items?.length === 0 && <Typography color="text.secondary">Bạn chưa nộp bài.</Typography>}
      {data?.items?.map(children)}
    </Stack>
  );
}

export default function SubmissionHistory() {
  const { profile } = useAuth();
  return <AccountHistory key={profile?.id} />;
}

function AccountHistory() {
  const [practice, setPractice] = useState(null);
  const [writing, setWriting] = useState(null);
  const [scores, setScores] = useState({});

  useEffect(() => {
    const controller = new AbortController();
    const load = (request, setData) => request(controller.signal).then(({ data: items }) => {
      if (!controller.signal.aborted) setData({ items });
    }).catch(() => {
      if (!controller.signal.aborted) setData({ error: true });
    });

    const keys = new Map();
    let fullListeningTests;
    async function gradingData(item) {
      if (item.kind === "reading") {
        const { data } = await userApi.getReadingTest(item.exerciseId, true, controller.signal);
        return prepareParts(data.parts).filter((part) => !item.section || part.section === item.section);
      }

      let ids = [item.exerciseId];
      if (item.kind === "listening-full") {
        fullListeningTests ??= getFullListeningTests(controller.signal);
        const test = (await fullListeningTests).find(({ id }) => String(id) === String(item.exerciseId));
        if (!test) throw new Error("Listening test not found");
        ids = test.parts.map(({ id }) => id);
      }

      const parts = await Promise.all(ids.map((id) => userApi.getListeningReview(id, controller.signal)));
      return parts.flatMap(({ data }) => data.questionSets);
    }

    async function loadPractice() {
      try {
        const { data: items } = await studentPracticeApi.history(controller.signal);
        if (controller.signal.aborted) return;
        setPractice({ items });
        const exercises = items.filter(({ kind }) => kind === "reading" || kind === "listening" || kind === "listening-full");
        for (let index = 0; index < exercises.length && !controller.signal.aborted; index += 4) {
          const batch = exercises.slice(index, index + 4);
          await Promise.all(batch.map(async (item) => {
            let label;
            try {
              const key = JSON.stringify([item.kind, item.exerciseId, item.section]);
              if (!keys.has(key)) keys.set(key, gradingData(item));
              const [{ data: attempt }, questions] = await Promise.all([
                studentPracticeApi.attempt(item.id, controller.signal), keys.get(key),
              ]);
              const score = item.kind === "reading" ? scoreReading : scoreListening;
              label = attempt?.answers ? practiceScoreLabel(score(questions, attempt.answers)) : "Chưa có điểm";
            } catch {
              label = "Không tải được điểm";
            }
            if (!controller.signal.aborted) setScores((current) => ({ ...current, [item.id]: label }));
          }));
        }
      } catch {
        if (!controller.signal.aborted) setPractice({ error: true });
      }
    }

    void loadPractice();
    load(userApi.getWritingHistory, setWriting);
    return () => controller.abort();
  }, []);

  return (
    <Box component="main" sx={{ minHeight: "100dvh", bgcolor: "#F6F8FC", py: 3 }}>
      <Container maxWidth="md">
        <Stack spacing={3}>
          <Typography component="h1" variant="h4" fontWeight={850}>Lịch sử làm bài</Typography>
          <HistoryList title="Reading, Listening và Dictation" data={practice}>
            {(item) => (
              <Paper key={item.id} variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" gap={1}>
                  <Box>
                    <Typography component="h3" fontWeight={800}>{item.title}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {skills[item.kind]} · {item.source === "selfPractice" ? "Tự luyện" : "Bài được giao"} · {new Date(item.completedAt).toLocaleString("vi-VN")}
                      {item.kind === "dictation" && ` · ${item.result.correct}/${item.result.total} câu đúng`}
                    </Typography>
                  </Box>
                  <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ xs: "flex-start", sm: "center" }} gap={1}>
                    {item.kind !== "dictation" && (
                      <Chip size="small" label={scores[item.id] ?? "Đang tính điểm…"} />
                    )}
                    <Button component={Link} to={historyReviewPath(item)}>
                      {item.kind === "dictation" ? "Làm lại" : "Xem đáp án"}
                    </Button>
                  </Stack>
                </Stack>
              </Paper>
            )}
          </HistoryList>
          <HistoryList title="Writing" data={writing}>
            {(item) => (
              <Paper key={item.id} variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" gap={1}>
                  <Box>
                    <Typography component="h3" fontWeight={800}>{item.title}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {item.taskType} · {item.wordCount} từ · {new Date(item.createdAt).toLocaleString("vi-VN")}
                    </Typography>
                  </Box>
                  <Stack direction="row" alignItems="center" gap={1}>
                    <Chip size="small" label={typeof item.band === "number" ? `Band ${item.band.toFixed(1)}` : item.status === "grading" ? "Đang chấm" : "Chưa có điểm"} />
                    <Button component={Link} to={`/writing-result/${item.id}`}>Xem bài</Button>
                  </Stack>
                </Stack>
              </Paper>
            )}
          </HistoryList>
        </Stack>
      </Container>
    </Box>
  );
}
