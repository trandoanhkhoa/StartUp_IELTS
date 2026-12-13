import { useEffect, useImperativeHandle, useRef, useState } from "react";
import useSavedPracticeResult from "../shared/useSavedPracticeResult.js";
import { correctAnswerLabels, listeningOptionLabel as optionLabel, normalizeListeningAnswer as normalize, practiceScoreLabel, scoreListening } from "../shared/practiceScore.js";
import SaveReviewVocabulary from "../shared/SaveReviewVocabulary.jsx";
import { Link, useLocation, useParams } from "react-router-dom";
import { Alert, Box, Button, Chip, Container, Paper, Stack, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";
import PauseRoundedIcon from "@mui/icons-material/PauseRounded";
import userApi from "@/api/user_api/userApi.jsx";
import ListeningContent from "../shared/ListeningContent.jsx";
import { useFullListeningTests } from "../js/listeningFullTests.js";
import { formatTime, resolveListeningAudio } from "../js/listeningMedia.js";

function transcriptWords(value) {
  return normalize(value)
    .replace(/(\d),(?=\d)/g, "$1")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function locateByTime(start, end, transcript) {
  if (!Number.isFinite(start) || start < 0) return null;

  const hasEnd = Number.isFinite(end) && end > start;
  const lines = transcript.filter((line, index) => {
    const lineEnd = line.timeTo ?? transcript[index + 1]?.timeFrom;
    if (!Number.isFinite(line.timeFrom)) return false;
    if (line.timeFrom === start) return true;
    return (hasEnd ? line.timeFrom < end : line.timeFrom < start) &&
      Number.isFinite(lineEnd) && lineEnd > start;
  });
  return { lineIds: lines.map((line) => line.id), start };
}

function locateByParagraph(ranges, transcript) {
  if (!Array.isArray(ranges)) return null;

  function lineIndex(position) {
    if (!Number.isInteger(position?.paragraph) || !Number.isInteger(position?.sentence)) return -1;
    const matches = (line) => line.paragraph === position.paragraph && line.sentence === position.sentence;
    const index = transcript.findIndex(matches);
    return index === transcript.findLastIndex(matches) ? index : -1;
  }

  const lines = ranges.flatMap((range) => {
    const first = lineIndex(range?.start);
    const last = lineIndex(range?.end);
    return first >= 0 && last >= first ? transcript.slice(first, last + 1) : [];
  });
  if (!lines.length) return null;
  return { lineIds: lines.map((line) => line.id), start: lines.find((line) => Number.isFinite(line.timeFrom))?.timeFrom };
}

function locateQuestion(question, transcript) {
  let info;
  try {
    info = typeof question.locateInfo === "string" ? JSON.parse(question.locateInfo) : question.locateInfo;
  } catch {
    info = null;
  }

  // Multiple-answer questions can store a separate location under each answer index.
  const entries = info && typeof info === "object"
    ? [info, ...Object.values(info).filter((entry) => entry?.time_ranges || entry?.paragraph_ranges)]
    : [];
  const locations = entries.flatMap((entry) => {
    const time = locateByTime(entry.time_ranges?.from, entry.time_ranges?.to, transcript);
    const paragraph = locateByParagraph(entry.paragraph_ranges, transcript);
    if (!time && !paragraph) return [];
    return [{ lineIds: time?.lineIds.length ? time.lineIds : paragraph?.lineIds ?? [], start: time?.start ?? paragraph?.start }];
  });

  if (locations.length) {
    const ids = new Set(locations.flatMap((location) => location.lineIds));
    const starts = locations.map((location) => location.start).filter(Number.isFinite);
    return {
      lineIds: transcript.filter((line) => ids.has(line.id)).map((line) => line.id),
      start: starts.length ? Math.min(...starts) : question.listenFrom,
    };
  }

  const timestamp = locateByTime(question.listenFrom, null, transcript);
  if (timestamp) return timestamp;

  const optionTexts = question.options.filter((option) => option.isCorrect ||
    question.correctLabels.includes(option.option)).map((option) => option.text);
  const phrases = [...optionTexts, ...question.correctLabels]
    .filter((value) => typeof value === "string")
    .map((value) => transcriptWords(value.replace(/^\s*[A-Z][.)]\s+/i, "")))
    .filter((phrase) => phrase.length > 1 || /^\d$/.test(phrase));
  const matches = transcript.filter((line) => {
    const words = " " + transcriptWords(line.value) + " ";
    return phrases.some((phrase) => words.includes(" " + phrase + " "));
  });
  return matches.length === 1 ? { lineIds: [matches[0].id], start: matches[0].timeFrom } : null;
}

export default function ListeningReviewPage() {
  const { id } = useParams();
  const { state } = useLocation();

  const saved = useSavedPracticeResult();
  if (saved.loading) return <Typography role="status">Đang tải lượt làm…</Typography>;
  if (saved.error) return <Alert severity="info">Không tìm thấy lượt làm trong tài khoản của bạn.</Alert>;
  return <ListeningReview key={id} id={id} answers={(saved.requested ? saved.result : state)?.answers} />;
}

export function FullListeningReviewPage() {
  const { id } = useParams();
  const { state } = useLocation();
  const saved = useSavedPracticeResult();
  if (saved.loading) return <Typography role="status">Đang tải lượt làm…</Typography>;
  if (saved.error) return <Alert severity="info">Không tìm thấy lượt làm trong tài khoản của bạn.</Alert>;
  return <FullListeningReview key={id} id={id} state={saved.requested ? saved.result : state} />;
}

function FullListeningReview({ id, state }) {
  const { tests, error, retry } = useFullListeningTests();
  const [partIndex, setPartIndex] = useState(0);
  const test = tests?.find((candidate) => String(candidate.id) === id);
  const [fullScore, setFullScore] = useState(null);
  const answers = state?.answers;

  useEffect(() => {
    if (!test || !answers) return;
    const controller = new AbortController();
    Promise.all(test.parts.map(({ id }) => userApi.getListeningReview(id, controller.signal)))
      .then((parts) => {
        if (!controller.signal.aborted) setFullScore(scoreListening(parts.flatMap(({ data }) => data.questionSets), answers));
      })
      .catch(() => {
        if (!controller.signal.aborted) setFullScore({ error: true });
      });
    return () => controller.abort();
  }, [test, answers]);

  if (!test) {
    return (
      <Container maxWidth="sm" sx={{ py: 6 }}>
        {error ? (
          <Alert severity="error" action={<Button onClick={retry}>Thử lại</Button>}>Không tải được bộ đề.</Alert>
        ) : tests ? (
          <Alert severity="info">Không tìm thấy bộ đề.</Alert>
        ) : (
          <Typography role="status">Đang tải bộ đề…</Typography>
        )}
      </Container>
    );
  }

  const { id: partId } = test.parts[partIndex];
  return (
    <ListeningReview
      key={partId}
      id={partId}
      answers={state?.answers}
      offset={partIndex * 10}
      numbers={state?.numbers}
      fullTest={test}
      fullScore={fullScore}
      partNavigation={
        <Stack direction="row" spacing={0.75} sx={{ mb: 2 }} aria-label="Xem đáp án từng part">
          {test.parts.map(({ id: itemId }, index) => (
            <Button
              key={itemId}
              variant={partIndex === index ? "contained" : "outlined"}
              aria-pressed={partIndex === index}
              onClick={() => setPartIndex(index)}
              sx={{ textTransform: "none" }}
            >
              Part {index + 1}
            </Button>
          ))}
        </Stack>
      }
    />
  );
}

function ListeningReview({ id, answers, offset = 0, numbers, fullTest, fullScore, partNavigation }) {
  const [review, setReview] = useState(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [filter, setFilter] = useState("all");
  const [located, setLocated] = useState(null);
  const transcriptPanelRef = useRef(null);
  const transcriptPlaybackRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();

    userApi.getListeningReview(id, controller.signal)
      .then(async ({ data }) => {
        if (controller.signal.aborted) return;
        if (data.questionSets.some((set) => !Object.hasOwn(set, "content"))) {
          const { data: test } = await userApi.getListeningTestById(id, controller.signal);
          const originalQuestions = new Map(test.questionSets.flatMap((set) =>
            set.questions.map((question) => [question.id, question]),
          ));
          data = {
            ...data,
            questionSets: data.questionSets.map((set, index) => ({
              ...test.questionSets[index],
              ...set,
              questions: set.questions.map((question) => ({ ...originalQuestions.get(question.id), ...question })),
            })),
          };
        }
        if (!controller.signal.aborted) setReview(data);
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        setError(requestError.response?.status === 404
          ? "Không tìm thấy bài nghe."
          : "Không tải được đáp án và transcript.");
      });

    return () => controller.abort();
  }, [id, attempt]);

  let questionNumber = offset;
  const groups = (review?.questionSets ?? []).map((set) => ({
    ...set,
    questions: set.questions.map((question) => {
      const submitted = answers?.[question.id];
      const submittedIds = Array.isArray(submitted) ? submitted : [submitted];
      const selectedOptions = question.options.filter((option) => submittedIds.includes(option.id));
      const submittedLabel = selectedOptions.length
        ? selectedOptions.map(optionLabel).join(" / ")
        : String(submitted ?? "").trim();
      const correctLabels = correctAnswerLabels(question);
      const correctOptions = question.options.filter((option) => option.isCorrect);
      let status = "unknown";

      if (answers && !submittedLabel) {
        status = "empty";
      } else if (answers && correctLabels.length) {
        const isCorrect = selectedOptions.length && correctOptions.length
          ? selectedOptions.length === correctOptions.length && selectedOptions.every((option) => option.isCorrect)
          : correctLabels.some((label) => normalize(label) === normalize(submittedLabel));
        status = isCorrect ? "correct" : "incorrect";
      }

      return {
        ...question, number: numbers?.[question.id] ?? ++questionNumber, submittedLabel, correctLabels, status,
        location: locateQuestion({ ...question, correctLabels }, review.transcript),
        selectedOptions,
      };
    }),
  }));
  const questions = groups.flatMap((group) => group.questions);
  const incorrect = questions.filter((question) => question.status === "incorrect").length;
  const correct = questions.filter((question) => question.status === "correct").length;
  const unanswered = questions.filter((question) => question.status === "empty").length;

  function locateAnswer(question) {
    const location = question.location;
    if (!location) return;

    setLocated({ questionId: question.id, lineIds: location.lineIds });
    if (Number.isFinite(location.start) && location.start >= 0) {
      void transcriptPlaybackRef.current?.playFrom(location.start);
    }
    const target = document.getElementById(`transcript-line-${location.lineIds[0]}`) ?? transcriptPanelRef.current;
    target?.scrollIntoView({ block: "nearest" });
    target?.focus({ preventScroll: true });
  }

  return (
    <Box data-review-vocabulary sx={{ minHeight: "100vh", bgcolor: "#F8FAFC" }}>
      <SaveReviewVocabulary kind="listening" exerciseId={id} />
      <Container maxWidth="xl" sx={{ py: { xs: 2, md: 3 } }}>
        <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: "wrap" }}>
          <Button component={Link} to={fullTest ? "/listening-full-tests" : "/listening"}>
            {fullTest ? "Danh sách bộ đề" : "Danh sách bài nghe"}
          </Button>
          <Button component={Link} to={fullTest ? `/listening-full-test/${fullTest.id}` : `/listening-test/${id}`}>Làm lại</Button>
        </Stack>
        <Typography component="h1" variant="h4" fontWeight={800} sx={{ mb: 1 }}>
          {fullTest ? `Đáp án ${fullTest.title}` : "Đáp án bài nghe"}
        </Typography>
        {answers && (fullTest || review) && (
          <Alert severity={fullScore?.error ? "warning" : "success"} icon={false} sx={{ mb: 2 }}>
            {fullTest ? (fullScore?.error ? "Không tải được điểm toàn bài."
              : fullScore ? practiceScoreLabel(fullScore) : "Đang tính điểm toàn bài…")
              : practiceScoreLabel(scoreListening(review.questionSets, answers))}
          </Alert>
        )}
        {partNavigation}

        {error && (
          <Alert severity="error" action={
            <Button color="inherit" onClick={() => {
              setError("");
              setAttempt((previous) => previous + 1);
            }}>Thử lại</Button>
          }>{error}</Alert>
        )}
        {!review && !error && <Typography role="status">Đang tải đáp án và transcript…</Typography>}

        {review && (
          <>
            <Typography color="text.secondary" sx={{ mb: 3 }}>{review.part.title}</Typography>
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" },
                gap: 2,
                alignItems: "start",
              }}
            >
              <ListeningTranscript
                transcript={review.transcript}
                source={review.part.audioSrc}
                playbackRef={transcriptPlaybackRef}
                panelRef={transcriptPanelRef}
                locatedLineIds={located?.lineIds ?? []}
              />

              <Paper
                component="section"
                aria-labelledby="listening-answer-heading"
                variant="outlined"
                sx={{
                  p: { xs: 2, sm: 3 },
                  borderRadius: 3,
                  minWidth: 0,
                  "& table": { borderCollapse: "collapse", width: "100%" },
                  "& th, & td": { border: "1px solid", borderColor: "divider", px: 1, py: 0.5 },
                  "& img": { maxWidth: "100%", height: "auto" },
                  "& p": { my: 0.75 },
                }}
              >
                <Typography id="listening-answer-heading" component="h2" variant="h6" fontWeight={800}>Đề bài và đáp án</Typography>
                <Typography id="listening-locate-unavailable" variant="body2" color="text.secondary">
                  Locate khả dụng khi câu hỏi có vị trí trong transcript hoặc mốc audio.
                </Typography>
                {answers && (
                  <>
                    <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ my: 1.5 }}>
                      <Chip size="small" color="success" variant="outlined" label={`${correct} đúng`} />
                      <Chip size="small" color="error" variant="outlined" label={`${incorrect} sai`} />
                      <Chip size="small" variant="outlined" label={`${unanswered} bỏ trống`} />
                    </Stack>
                    <ToggleButtonGroup
                      size="small" exclusive value={filter} aria-label="Lọc đáp án"
                      onChange={(_, next) => { if (next !== null) setFilter(next); }}
                    >
                      <ToggleButton value="all">Tất cả</ToggleButton>
                      <ToggleButton value="incorrect">Câu sai</ToggleButton>
                      <ToggleButton value="empty">Bỏ trống</ToggleButton>
                    </ToggleButtonGroup>
                  </>
                )}
                {filter !== "all" && !questions.some((question) => question.status === filter) && (
                  <Typography color="text.secondary" sx={{ mt: 2 }}>Không có câu hỏi phù hợp.</Typography>
                )}
                {groups.map((set, index) => {
                  const visible = set.questions.filter((question) => filter === "all" || question.status === filter);
                  if (!visible.length) return null;

                  return (
                    <Box component="section" key={set.id ?? index} sx={{ mt: 3 }}>
                      <Typography component="h3" variant="subtitle1" fontWeight={800}>
                        {set.title || `Câu ${set.questions[0].number}–${set.questions.at(-1).number}`}
                      </Typography>
                      <Box sx={{ overflowX: "auto", mb: 1 }}>
                        <ListeningContent html={set.description} />
                        <ListeningContent
                          html={set.content}
                          renderGap={(gapIndex) => {
                            const question = set.questions[gapIndex];
                            if (!question) return null;
                            return (
                              <Box component="span" sx={{ display: "inline-block", px: 0.75, borderRadius: 1, bgcolor: "#E0F2FE", fontWeight: 700 }}>
                                {question.number}. {question.correctLabels.join(" / ") || "…"}
                              </Box>
                            );
                          }}
                        />
                      </Box>
                      {visible.map((question) => (
                        <ReviewAnswer
                          key={question.id}
                          question={question}
                          hasAnswers={Boolean(answers)}
                          located={located?.questionId === question.id}
                          canLocate={Boolean(question.location?.lineIds.length ||
                            (Number.isFinite(question.location?.start) && question.location.start >= 0 && resolveListeningAudio(review.part.audioSrc)))}
                          onLocate={() => locateAnswer(question)}
                        />
                      ))}
                    </Box>
                  );
                })}
              </Paper>
            </Box>
          </>
        )}
      </Container>
    </Box>
  );
}

function ReviewAnswer({ question, hasAnswers, located, canLocate, onLocate }) {
  const { number, submittedLabel, correctLabels, status } = question;

  return (
    <Box sx={{ py: 1.25, borderTop: "1px solid", borderColor: "divider", overflowWrap: "anywhere" }}>
      <Stack direction="row" spacing={1} alignItems="baseline">
        <Typography component="span" fontWeight={800} color="primary.dark">{number}.</Typography>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <ListeningContent html={question.text || question.title} />
          {!!question.options.length && (
            <Stack component="ul" spacing={0.25} sx={{ listStyle: "none", pl: 0, my: 0.5 }}>
              {question.options.map((option) => (
                <Typography
                  component="li"
                  variant="body2"
                  key={option.id}
                  color={option.isCorrect ? "success.dark" : question.selectedOptions.includes(option) ? "error.dark" : "text.secondary"}
                  fontWeight={option.isCorrect ? 700 : 400}
                >
                  {optionLabel(option)}
                </Typography>
              ))}
            </Stack>
          )}
          <Typography fontWeight={700} color="success.dark">
            {correctLabels.length ? `Đáp án: ${correctLabels.join(" / ")}` : "Chưa có đáp án"}
          </Typography>
          {hasAnswers && (
            <Typography variant="body2" color={status === "incorrect" ? "error.dark" : "text.secondary"}>
              {submittedLabel ? `Bạn trả lời: ${submittedLabel}` : "Bạn chưa trả lời"}
            </Typography>
          )}
        </Box>
        <Button
          size="small"
          variant={located ? "contained" : "outlined"}
          disabled={!canLocate}
          onClick={onLocate}
          aria-label={`Locate câu ${number}`}
          aria-describedby={canLocate ? undefined : "listening-locate-unavailable"}
        >
          Locate
        </Button>
      </Stack>
    </Box>
  );
}

function ListeningTranscript({ transcript, source, playbackRef, panelRef, locatedLineIds }) {
  const audioRef = useRef(null);
  const clipEnd = useRef(null);
  const playRequest = useRef(0);
  const [playingId, setPlayingId] = useState(null);
  const [audioError, setAudioError] = useState("");
  const audioSrc = resolveListeningAudio(source);
  const [speed, setSpeed] = useState(1);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = speed;
  }, [audioSrc, speed]);

  async function playFrom(start, end = null, lineId = null) {
    const audio = audioRef.current;
    if (!audio) return;

    const request = ++playRequest.current;
    clipEnd.current = end;
    setAudioError("");
    setPlayingId(lineId);
    try {
      audio.currentTime = start;
      await audio.play();
    } catch {
      if (request === playRequest.current) {
        clipEnd.current = null;
        setPlayingId(null);
        setAudioError("Không phát được đoạn audio này.");
      }
    }
  }

  useImperativeHandle(playbackRef, () => ({ playFrom }));

  function toggleLine(line, nextLine) {
    const audio = audioRef.current;
    if (!audio) return;
    if (playingId === line.id) {
      audio.pause();
      return;
    }

    const end = [line.timeTo, nextLine?.timeFrom]
      .find((time) => Number.isFinite(time) && time > line.timeFrom) ?? null;
    void playFrom(line.timeFrom, end, line.id);
  }

  return (
    <Paper
      ref={panelRef}
      component="section"
      tabIndex={-1}
      aria-labelledby="listening-transcript-heading"
      variant="outlined"
      sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3, minWidth: 0, position: { md: "sticky" }, top: { md: 16 } }}
    >
      <Typography id="listening-transcript-heading" component="h2" variant="h6" fontWeight={800} sx={{ mb: 1.5 }}>
        Audio và transcript
      </Typography>
      {audioError && <Alert severity="error" sx={{ mb: 1.5 }}>{audioError}</Alert>}
      {!transcript.length && <Typography color="text.secondary">Bài nghe này chưa có transcript.</Typography>}
      {audioSrc && (
        <Box
          component="audio"
          ref={audioRef}
          src={audioSrc}
          preload="metadata"
          controls
          aria-label="Phát toàn bộ bài nghe"
          sx={{ display: "block", width: "100%", mb: 2 }}
          onPlay={() => setAudioError("")}
          onPause={() => {
            clipEnd.current = null;
            setPlayingId(null);
          }}
          onTimeUpdate={(event) => {
            const audio = event.currentTarget;
            if (clipEnd.current !== null && audio.currentTime >= clipEnd.current) {
              audio.pause();
              setPlayingId(null);
            }
          }}
          onEnded={() => {
            clipEnd.current = null;
            setPlayingId(null);
          }}
          onError={() => {
            setPlayingId(null);
            setAudioError("Không tải được audio của bài nghe.");
          }}
        />
      )}
      {audioSrc && (
        <Typography component="label" variant="body2" sx={{ display: "block", mb: 1 }}>
          Tốc độ{" "}
          <Box component="select" value={speed} onChange={(event) => setSpeed(Number(event.target.value))} sx={{ font: "inherit" }}>
            {[0.75, 1, 1.25, 1.5, 2].map((rate) => <option key={rate} value={rate}>{rate}×</option>)}
          </Box>
        </Typography>
      )}
      <Stack component="ol" spacing={1} sx={{ listStyle: "none", p: 0, m: 0, maxHeight: { md: "max(240px, calc(100dvh - 220px))" }, overflowY: { md: "auto" } }}>
        {transcript.map((line, index) => {
          const playing = playingId === line.id;
          const hasStart = Number.isFinite(line.timeFrom) && line.timeFrom >= 0;

          return (
            <Stack
              component="li"
              key={line.id}
              id={`transcript-line-${line.id}`}
              tabIndex={-1}
              direction="row"
              spacing={1.5}
              alignItems="flex-start"
              sx={{ p: 1, borderRadius: 2, bgcolor: locatedLineIds.includes(line.id) ? "#FEF3C7" : playing ? "#E0F2FE" : "#F8FAFC" }}
            >
              <Button
                size="small"
                variant={playing ? "contained" : "outlined"}
                disabled={!audioSrc || !hasStart}
                aria-label={playing ? `Dừng câu ${index + 1}` : `Nghe câu ${index + 1}`}
                startIcon={playing ? <PauseRoundedIcon /> : <PlayArrowRoundedIcon />}
                onClick={() => toggleLine(line, transcript[index + 1])}
                sx={{ flexShrink: 0, fontVariantNumeric: "tabular-nums" }}
              >
                {hasStart ? formatTime(line.timeFrom) : "—"}
              </Button>
              <Box>
                {line.speaker && <Typography variant="caption" fontWeight={700} color="text.secondary">{line.speaker}</Typography>}
                <Typography>{line.value}</Typography>
              </Box>
            </Stack>
          );
        })}
      </Stack>
    </Paper>
  );
}

