import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { PracticeNotice, usePracticeAttempt } from "../shared/PracticeProgress.jsx";
import { practiceAttemptPath } from "@/api/user_api/studentPracticeApi.js";
import ListeningContent from "../shared/ListeningContent.jsx";
import useTextHighlight from "../shared/useTextHighlight.jsx";
import usePracticeTimer, { isValidPracticeMinutes } from "../js/usePracticeTimer.js";
import { PracticeTimeDialog, PracticeTimeField } from "../shared/PracticeTimeControls.jsx";
import { formatTime, resolveListeningAudio } from "../js/listeningMedia.js";
import { fullListeningMinutes, getFullListeningTests } from "../js/listeningFullTests.js";
import userApi from "@/api/user_api/userApi.jsx";
import { useNavigate, useParams } from "react-router-dom";
import {
  Alert,
  AppBar,
  Box,
  Button,
  Chip,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Drawer,
  FormControl,
  IconButton,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Slider,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";

import AccessTimeRoundedIcon from "@mui/icons-material/AccessTimeRounded";
import SettingsRoundedIcon from "@mui/icons-material/SettingsRounded";
import SendRoundedIcon from "@mui/icons-material/SendRounded";
import FlagOutlinedIcon from "@mui/icons-material/FlagOutlined";
import FlagRoundedIcon from "@mui/icons-material/FlagRounded";
import NotesRoundedIcon from "@mui/icons-material/NotesRounded";
import MenuBookRoundedIcon from "@mui/icons-material/MenuBookRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";
import PauseRoundedIcon from "@mui/icons-material/PauseRounded";
import Replay5RoundedIcon from "@mui/icons-material/Replay5Rounded";
import Forward5RoundedIcon from "@mui/icons-material/Forward5Rounded";
import VolumeUpRoundedIcon from "@mui/icons-material/VolumeUpRounded";
import HeadphonesRoundedIcon from "@mui/icons-material/HeadphonesRounded";
import DragIndicatorRoundedIcon from "@mui/icons-material/DragIndicatorRounded";

const ui = {
  primary: "#0EA5E9",
  primaryDark: "#0284C7",
  primaryLight: "#E0F2FE",
  bg: "#F8FAFC",
  card: "#FFFFFF",
  text: "#0F172A",
  muted: "#64748B",
  border: "#E2E8F0",
  orange: "#F47745",
  green: "#16A34A",
  warning: "#F59E0B",
};

// ==========================================
// QUESTION DATA
// ==========================================

const answerBankTypes = new Set(["MATCHING_ENDINGS", "MATCHING_FEATURES", "NOTE_COMPLETION"]);
const answerDragType = "application/x-listening-answer";

function answerOptionKey(option) {
  return JSON.stringify([option.code, option.label]);
}

function normalizeQuestionSets(questionSets, firstNumber = 0, countChoiceSlots = false) {
  let number = firstNumber;
  return questionSets.map((set) => {
    const questions = set.questions.map((question) => {
      const maxSelections = question.questionType?.includes("MULTIPLE_CHOICE_MANY") || set.questionType === "MULTIPLE_CHOICE_MANY"
        ? Math.max(2, set.maxSelections ?? 0)
        : 1;
      const slotCount = countChoiceSlots ? maxSelections : 1;
      const first = number + 1;
      number += slotCount;
      return {
        id: question.id,
        number: first,
        slotCount,
        prompt: question.text || question.title,
        qType: (question.questionType || set.questionType || "Question").replaceAll("_", " "),
        showChoices: set.questionType !== "NOTE_COMPLETION" && /CHOICE/i.test(`${set.questionType ?? ""} ${question.questionType ?? ""}`),
        maxSelections,
        options: question.options.map((option) => ({
          id: option.id,
          code: option.option,
          label: option.text && option.text !== option.option
            ? [option.option, option.text.replace(/^\s*[A-Z]\.\s+/i, "")].filter(Boolean).join(". ")
            : option.option || option.text,
        })),
      };
    });
    const document = new DOMParser().parseFromString(set.content ?? "", "text/html");
    const gapCount = document.body.querySelectorAll(".gap-placeholder").length;
    const inlineQuestions = questions.slice(0, gapCount);
    const reusableOptions = set.questionType === "MATCHING_FEATURES" &&
      /\bmore\s+than\s+once\b/i.test(
        (set.description ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/gi, " "),
      );
    const bankOptions = answerBankTypes.has(set.questionType)
      ? [...new Map(questions.flatMap((question) => question.options)
          .map((option) => [answerOptionKey(option), option])).values()]
      : [];
    return {
      ...set,
      questions,
      inlineQuestions,
      bankOptions,
      reusableOptions,
    };
  });
}
function answeredSlots(answer) {
  return Array.isArray(answer) ? answer.length : Number(Boolean(String(answer).trim()));
}

function BankAnswer({ question, value, availableKeys, dropProps, dropActive, onFocus, onChange, inline }) {
  const ref = useRef(null);
  const restoreFocus = useRef(false);
  const selected = question.options.find((option) => option.id === value);

  useLayoutEffect(() => {
    if (selected || !restoreFocus.current) return;
    restoreFocus.current = false;
    ref.current?.querySelector('[role="combobox"]')?.focus();
  }, [selected]);

  return (
    <Box
      ref={ref}
      component="span"
      {...dropProps}
      sx={{
        gridArea: inline ? undefined : "answer",
        display: "inline-flex", alignItems: "center", verticalAlign: "middle",
        minWidth: 0, maxWidth: "100%", width: inline ? "auto" : "100%",
        borderRadius: 1, bgcolor: dropActive ? ui.primaryLight : "transparent",
        outline: dropActive ? `1px solid ${ui.primary}` : undefined,
      }}
    >
      {selected ? (
        <Box
          component="span"
          sx={{
            display: "inline-flex", alignItems: "center", justifyContent: "space-between",
            width: "100%", minWidth: 0, gap: 0.5, pl: 0.75, py: 0.15,
            borderRadius: 1, border: `1px solid ${ui.primary}`, bgcolor: ui.primaryLight,
          }}
        >
          <Box component="span" sx={{ minWidth: 0, overflowWrap: "anywhere" }}>{selected.label}</Box>
          <IconButton
            size="small"
            data-clear-answer
            aria-label={`Bỏ đáp án câu ${question.number}`}
            onFocus={onFocus}
            onClick={() => {
              restoreFocus.current = true;
              onChange("");
            }}
            sx={{ p: 0.35, flexShrink: 0, color: ui.primaryDark }}
          >
            <CloseRoundedIcon fontSize="small" />
          </IconButton>
        </Box>
      ) : (
        <Select
          size="small"
          displayEmpty
          fullWidth={!inline}
          value=""
          inputProps={{ "aria-label": `Đáp án câu ${question.number}` }}
          onFocus={onFocus}
          onChange={(event) => onChange(event.target.value)}
          renderValue={() => "Chọn"}
          sx={{ minWidth: 76, fontSize: "inherit", "& .MuiSelect-select": { py: inline ? 0.25 : 0.5 } }}
        >
          {question.options.filter((option) => availableKeys.has(answerOptionKey(option))).map((option) => (
            <MenuItem key={option.id} value={option.id} sx={{ whiteSpace: "normal", overflowWrap: "anywhere" }}>
              {option.label}
            </MenuItem>
          ))}
        </Select>
      )}
    </Box>
  );
}

function QuestionFlag({ flagged, number, onClick }) {
  return (
    <IconButton size="small" aria-label={`Đánh dấu câu ${number}`} aria-pressed={flagged} onClick={onClick}
      sx={{ p: 0.4, color: flagged ? ui.warning : ui.muted }}>
      {flagged ? <FlagRoundedIcon fontSize="inherit" /> : <FlagOutlinedIcon fontSize="inherit" />}
    </IconButton>
  );
}

function TableSelection({ questions, getAnswer, updateAnswer, toggleFlag, setActiveQuestion }) {
  const columnLabel = (option) => option.code || option.label;
  const columns = [...new Set(questions.flatMap((question) => question.options.map(columnLabel)))];

  return (
    <Box sx={{ overflowX: "auto" }}>
      <Box component="table" aria-label="Bảng chọn đáp án" sx={{ width: "100%", fontSize: "0.9em", lineHeight: 1.35, overflowWrap: "anywhere" }}>
        <Box component="thead" sx={{ bgcolor: ui.primaryLight, color: ui.primaryDark }}>
          <tr>
            <th scope="col">Câu hỏi</th>
            {columns.map((column) => <th key={column} scope="col">{column}</th>)}
            <th scope="col" aria-label="Đánh dấu" />
          </tr>
        </Box>
        <tbody>
          {questions.map((question) => {
            const answer = getAnswer(question.id);
            const options = new Map(question.options.map((option) => [columnLabel(option), option]));

            return (
              <Box
                component="tr"
                key={question.id}
                id={`question-${question.id}`}
                sx={{ "&:focus-within": { bgcolor: "#F5FAFE" } }}
              >
                <Box component="th" scope="row" sx={{ textAlign: "left", fontWeight: 500, minWidth: "12ch" }}>
                  <Box component="span" sx={{ color: ui.primaryDark, fontWeight: 850, mr: 0.75 }}>
                    {question.number}.
                  </Box>
                  <Box sx={{ display: "inline-block", "& p": { my: 0 } }}>
                    <ListeningContent html={question.prompt} />
                  </Box>
                </Box>
                {columns.map((column) => {
                  const option = options.get(column);
                  const selected = option && answer.answer === option.id;

                  return (
                    <Box key={column} component="td" sx={{ textAlign: "center", bgcolor: selected ? ui.primaryLight : "transparent" }}>
                      {option && (
                        <Box
                          component="input"
                          type="radio"
                          name={`table-answer-${question.id}`}
                          aria-label={`Câu ${question.number}, đáp án ${option.label || column}`}
                          checked={Boolean(selected)}
                          onFocus={() => setActiveQuestion(question.id)}
                          onChange={() => updateAnswer(question.id, { answer: option.id })}
                          sx={{ m: 0, width: 17, height: 17, accentColor: ui.primaryDark, cursor: "pointer", verticalAlign: "middle" }}
                        />
                      )}
                    </Box>
                  );
                })}
                <Box component="td" sx={{ textAlign: "center" }}>
                  <QuestionFlag flagged={answer.flagged} number={question.number} onClick={() => toggleFlag(question.id)} />
                </Box>
              </Box>
            );
          })}
        </tbody>
      </Box>
    </Box>
  );
}

function Surface({ children, sx = {}, ...props }) {
  return (
    <Paper
      elevation={0}
      {...props}
      sx={{
        bgcolor: ui.card,
        border: `1px solid ${ui.border}`,
        borderRadius: 3,
        boxShadow: "0 3px 14px rgba(15,23,42,.035)",
        ...sx,
      }}
    >
      {children}
    </Paper>
  );
}

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function ListeningTestPage() {
  const { id: listeningPartId } = useParams();

  return <ListeningTestLoader key={listeningPartId} listeningPartId={listeningPartId} />;
}

export function FullListeningTestPage() {
  const { id } = useParams();
  return <ListeningTestLoader key={id} listeningPartId={id} full />;
}

async function loadListeningTest(id, full, signal) {
  if (!full) {
    const { data } = await userApi.getListeningTestById(id, signal);
    return { ...data, questionSets: normalizeQuestionSets(data.questionSets) };
  }

  const tests = await getFullListeningTests(signal);
  const test = tests.find((candidate) => String(candidate.id) === id);
  if (!test) return { error: "Không tìm thấy bộ đề đủ bốn part." };

  const details = await Promise.all(test.parts.map(({ id: partId }) =>
    userApi.getListeningTestById(partId, signal).then(({ data }) => data),
  ));
  if (details.some(({ questionSets }) => !questionSets.some((set) => set.questions.length))) {
    return { error: "Bộ đề có part chưa có câu hỏi." };
  }

  const questionSets = details.flatMap(({ questionSets: sets }, partIndex) =>
    normalizeQuestionSets(sets, partIndex * 10, true).map((set) => ({ ...set, partIndex })),
  );
  return {
    part: { id: test.id, title: test.title, time: fullListeningMinutes },
    fullTest: { parts: details.map(({ part }) => part) },
    questionSets,
  };
}

function ListeningTestLoader({ listeningPartId, full = false }) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    loadListeningTest(listeningPartId, full, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setResult(data);
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setResult({ error: error.response?.status === 404
            ? "Không tìm thấy bài nghe."
            : "Không tải được bài nghe. Vui lòng thử lại." });
        }
      });

    return () => controller.abort();
  }, [listeningPartId, full, attempt]);

  if (!result || result.error || !result.questionSets.some((set) => set.questions.length)) {
    return (
      <Container maxWidth="sm" sx={{ py: 6 }}>
        {result?.error ? (
          <Alert severity="error" action={
            <Button color="inherit" onClick={() => {
              setResult(null);
              setAttempt((previous) => previous + 1);
            }}>Thử lại</Button>
          }>
            {result.error}
          </Alert>
        ) : result ? (
          <Alert severity="info">Phần nghe này chưa có câu hỏi.</Alert>
        ) : (
          <Typography role="status">Đang tải bài nghe…</Typography>
        )}
      </Container>
    );
  }

  return <ListeningTest part={result.part} questionSets={result.questionSets} fullTest={result.fullTest} />;
}

function ListeningTest({ part, questionSets, fullTest }) {
  const navigate = useNavigate();
  const allQuestions = useMemo(
    () => questionSets.flatMap((set) => set.questions),
    [questionSets],
  );
  const [answers, setAnswers] = useState(() =>
    allQuestions.map(({ id }) => ({ id, answer: "", flagged: false, note: "" })),
  );
  const [activeQuestion, setActiveQuestion] = useState(allQuestions[0].id);
  const [dropQuestionId, setDropQuestionId] = useState(null);
  const draggedAnswer = useRef(null);
  const [partIndex, setPartIndex] = useState(0);
  const questionGroups = useMemo(() => fullTest
    ? fullTest.parts.map((_, index) =>
      questionSets.filter((set) => set.partIndex === index).flatMap((set) => set.questions))
    : [allQuestions], [allQuestions, fullTest, questionSets]);
  const pendingQuestion = useRef(null);
  const mainRef = useRef(null);
  const { started, minutes, remaining: timeLeft, start, extend } = usePracticeTimer(
    part.time > 0 ? part.time : 40,
    submitTest,
  );
  const practice = usePracticeAttempt(fullTest ? "listening-full" : "listening", part.id, 0, started);
  const [durationDraft, setDurationDraft] = useState(null);
  const [timerOpen, setTimerOpen] = useState(false);
  const durationInput = durationDraft ?? String(minutes);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [submitOpen, setSubmitOpen] = useState(false);

  const [fontSize, setFontSize] = useState(14);

  const [highlightOn, setHighlightOn] = useState(true);
  const { canHighlight, regionHandlers, menu: highlightMenu, closeMenu: closeHighlightMenu } =
    useTextHighlight("listening-highlight", highlightOn);
  const highlightRegion = {
    ...regionHandlers,
    sx: {
      userSelect: "text",
      "& ::highlight(listening-highlight)": { backgroundColor: "#FFEB3B", color: ui.text },
    },
  };

  const [tool, setTool] = useState(null);

  const [dictionaryWord, setDictionaryWord] = useState("");

  const [globalNote, setGlobalNote] = useState("");

  // Audio states
  const audioRef = useRef(null);
  const [audioError, setAudioError] = useState("");
  const currentPart = fullTest?.parts[partIndex] ?? part;
  const audioSrc = resolveListeningAudio(currentPart.audioSrc);
  const resumeOnSwitch = useRef(false);
  const audioPositions = useRef({});

  const [playing, setPlaying] = useState(false);

  const [duration, setDuration] = useState(0);

  const [current, setCurrent] = useState(0);

  const [volume, setVolume] = useState(0.85);

  const [speed, setSpeed] = useState(1);

  // ----------------------------------------
  // STATISTICS
  // ----------------------------------------

  const getAnswer = (id) =>
    answers.find((a) => a.id === id) || {
      answer: "",
      flagged: false,
      note: "",
    };

  let questionCount = 0;
  let answeredCount = 0;
  let flaggedCount = 0;
  for (const { id, slotCount } of allQuestions) {
    const answer = getAnswer(id);
    questionCount += slotCount;
    answeredCount += Math.min(slotCount, answeredSlots(answer.answer));
    if (answer.flagged) flaggedCount += slotCount;
  }
  const unansweredCount = questionCount - answeredCount;

  // ----------------------------------------
  // TIMER
  // ----------------------------------------

  function submitTest() {
    setSubmitOpen(false);
    const result = {
      answers: Object.fromEntries(answers.map(({ id, answer }) => [id, answer])),
      numbers: fullTest ? Object.fromEntries(allQuestions.map(({ id, number }) => [id, number])) : undefined,
    };
    const exercise = { kind: fullTest ? "listening-full" : "listening", exerciseId: part.id };
    practice.complete(result, (attemptId) => navigate(practiceAttemptPath(exercise, attemptId), { state: result }));
  }

  // ----------------------------------------
  // AUDIO
  // ----------------------------------------

  useEffect(() => {
    const audio = audioRef.current;

    if (!audio) return;

    audio.volume = volume;
    audio.playbackRate = speed;
  }, [volume, speed]);

  const playAudio = useCallback(async (audio) => {
    const source = audio.getAttribute("src");
    if (!source) return;
    try {
      await audio.play();
    } catch (error) {
      if (error.name !== "AbortError" && audio.getAttribute("src") === source) {
        setAudioError("Không phát được audio của bài nghe.");
      }
    }
  }, [setAudioError]);

  useEffect(() => {
    const shouldPlay = resumeOnSwitch.current;
    resumeOnSwitch.current = false;
    if (shouldPlay && audioRef.current) void playAudio(audioRef.current);
  }, [audioSrc, partIndex, playAudio]);

  function switchPart(nextIndex, autoplay = playing, questionId = questionGroups[nextIndex][0].id) {
    if (nextIndex === partIndex) return;
    const audio = audioRef.current;
    if (audio) audioPositions.current[partIndex] = audio.ended ? 0 : audio.currentTime;
    resumeOnSwitch.current = autoplay;
    setPartIndex(nextIndex);
    setActiveQuestion(questionId);
    closeHighlightMenu();
    setCurrent(0);
    setDuration(0);
    setPlaying(false);
    setAudioError("");
    mainRef.current?.scrollTo({ top: 0 });
  }

  const startTest = () => {
    if (!start(durationInput)) return;

    const audio = audioRef.current;
    if (audio) void playAudio(audio);
  };

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!started || !audio) return;

    if (audio.paused) {
      void playAudio(audio);
    } else {
      audio.pause();
    }
  };

  const seekAudio = (value) => {
    const audio = audioRef.current;

    if (audio) {
      audio.currentTime = value;
    }

    setCurrent(value);
  };

  const skipAudio = (seconds) => {
    const audio = audioRef.current;

    if (!audio) return;

    const nextTime = Math.max(
      0,
      Math.min(duration || 0, audio.currentTime + seconds),
    );

    seekAudio(nextTime);
  };

  // ----------------------------------------
  // ANSWERS
  // ----------------------------------------

  const updateAnswer = (id, patch) => {
    setAnswers((prev) =>
      prev.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    );
  };

  function startAnswerDrag(event, set, option) {
    const key = answerOptionKey(option);
    draggedAnswer.current = { setId: set.id, key };
    event.dataTransfer.setData(answerDragType, key);
    event.dataTransfer.effectAllowed = set.reusableOptions ? "copy" : "move";
  }

  function finishAnswerDrag() {
    draggedAnswer.current = null;
    setDropQuestionId(null);
  }

  function setBankAnswer(set, question, optionId) {
    const option = question.options.find((item) => item.id === optionId);
    const optionKey = option && answerOptionKey(option);
    setAnswers((previous) => previous.map((entry) => {
      if (entry.id === question.id) return { ...entry, answer: option?.id ?? "" };
      if (!optionKey || set.reusableOptions) return entry;

      const otherQuestion = set.questions.find((item) => item.id === entry.id);
      const otherOption = otherQuestion?.options.find((item) => item.id === entry.answer);
      return otherOption && answerOptionKey(otherOption) === optionKey ? { ...entry, answer: "" } : entry;
    }));
    setActiveQuestion(question.id);
  }

  function answerDropProps(set, question) {

    function getDraggedOption() {
      const drag = draggedAnswer.current;
      if (!drag || drag.setId !== set.id) return undefined;
      return question.options.find((option) => answerOptionKey(option) === drag.key);
    }

    return {
      onDragOver(event) {
        if (!getDraggedOption()) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = set.reusableOptions ? "copy" : "move";
        setDropQuestionId(question.id);
      },
      onDragLeave(event) {
        if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
        setDropQuestionId((id) => id === question.id ? null : id);
      },
      onDrop(event) {
        const option = getDraggedOption();
        if (!option || event.dataTransfer.getData(answerDragType) !== answerOptionKey(option)) return;
        event.preventDefault();
        setBankAnswer(set, question, option.id);
        finishAnswerDrag();
      },
    };
  }

  const toggleFlag = (id) => {
    const answer = getAnswer(id);

    updateAnswer(id, {
      flagged: !answer.flagged,
    });
  };

  const activeItem = allQuestions.find((question) => question.id === activeQuestion);
  const activeAnswer = getAnswer(activeQuestion);

  function focusQuestion(id) {
    const target = document.getElementById(`question-${id}`);
    target?.scrollIntoView({ block: "nearest", inline: "nearest" });
    target?.querySelector('input:not([aria-hidden]), [role="combobox"], [data-clear-answer]')?.focus({ preventScroll: true });
  }

  useLayoutEffect(() => {
    if (pendingQuestion.current == null) return;
    focusQuestion(pendingQuestion.current);
    pendingQuestion.current = null;
  }, [partIndex]);

  function jumpToQuestion(id, index) {
    if (index !== partIndex) {
      pendingQuestion.current = id;
      switchPart(index, playing, id);
      return;
    }
    setActiveQuestion(id);
    focusQuestion(id);
  }
  // ==========================================
  // RENDER
  // ==========================================

  return (
    <Box
      sx={{
        height: "100dvh",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        bgcolor: ui.bg,
        color: ui.text,
      }}
    >
      <PracticeNotice notice={practice.notice} closeNotice={practice.closeNotice} />
      {highlightMenu}
      {/* ====================================
          TOP HEADER
      ==================================== */}

      <AppBar
        position="static"
        elevation={0}
        sx={{
          bgcolor: "rgba(255,255,255,.96)",
          color: ui.text,
          borderBottom: `1px solid ${ui.border}`,
          backdropFilter: "blur(12px)",
        }}
      >
        <Container maxWidth="xl">
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            sx={{
              py: 1.3,
              gap: 1,
            }}
          >
            {/* Logo and title */}

            <Stack direction="row" alignItems="center" spacing={1.2}>
              <Box
                sx={{
                  width: 42,
                  height: 42,
                  borderRadius: 2.5,
                  bgcolor: ui.primaryLight,
                  color: ui.primaryDark,
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <HeadphonesRoundedIcon />
              </Box>

              <Box {...highlightRegion}>
                <Typography
                  sx={{
                    fontWeight: 900,
                    fontSize: {
                      xs: 14,
                      sm: 17,
                    },
                  }}
                >
                  {part.title || "IELTS Listening"}
                </Typography>

                <Typography variant="caption" color={ui.muted}>
                  {fullTest ? "IELTS Listening trọn bộ" : part.passage ? `IELTS Listening · Part ${part.passage}` : "IELTS Listening"}
                </Typography>
              </Box>
            </Stack>

            {/* Header actions */}

            <Stack direction="row" alignItems="center" spacing={1}>
              <Chip
                size="small"
                label={`${answeredCount}/${questionCount} answered`}
                sx={{
                  display: {
                    xs: "none",
                    sm: "flex",
                  },
                  bgcolor: ui.primaryLight,
                  color: ui.primaryDark,
                  fontWeight: 800,
                }}
              />

              <Button
                disabled={!started || timeLeft === 0}
                aria-label={`Chỉnh thời gian, còn ${formatTime(timeLeft)}`}
                title="Chỉnh thời gian"
                onClick={() => setTimerOpen(true)}
                sx={{ px: 1.2, py: 0.8, minWidth: 0, borderRadius: 2, bgcolor: "#F1F5F9", color: ui.text, gap: 0.7 }}
              >
                <AccessTimeRoundedIcon
                  sx={{
                    color: ui.primary,
                    fontSize: 19,
                  }}
                />

                <Typography
                  sx={{
                    fontWeight: 900,
                    fontSize: 14,
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {formatTime(timeLeft)}
                </Typography>
              </Button>

              <Tooltip title="Cài đặt">
                <IconButton
                  onClick={() => setSettingsOpen(true)}
                  sx={{
                    border: `1px solid ${ui.border}`,
                    borderRadius: 2.5,
                    bgcolor: "#fff",
                  }}
                >
                  <SettingsRoundedIcon />
                </IconButton>
              </Tooltip>

              <Button
                variant="contained"
                startIcon={
                  <SendRoundedIcon
                    sx={{
                      display: {
                        xs: "none",
                        sm: "block",
                      },
                    }}
                  />
                }
                onClick={() => setSubmitOpen(true)}
                sx={{
                  bgcolor: ui.primary,
                  borderRadius: 2.5,
                  px: {
                    xs: 1.5,
                    sm: 2.5,
                  },
                  fontWeight: 900,
                  boxShadow: "none",
                  "&:hover": {
                    bgcolor: ui.primaryDark,
                    boxShadow: "none",
                  },
                }}
              >
                <Box
                  component="span"
                  sx={{
                    display: {
                      xs: "none",
                      sm: "inline",
                    },
                  }}
                >
                  Nộp bài
                </Box>

                <Box
                  component="span"
                  sx={{
                    display: {
                      xs: "inline",
                      sm: "none",
                    },
                  }}
                >
                  Nộp
                </Box>
              </Button>
            </Stack>
          </Stack>
        </Container>
        <LinearProgress
          variant="determinate"
          value={(answeredCount / questionCount) * 100}
          aria-label="Tiến độ làm bài"
          sx={{ height: 3, bgcolor: ui.primaryLight, "& .MuiLinearProgress-bar": { bgcolor: ui.primary } }}
        />
      </AppBar>

      {fullTest && (
        <Container maxWidth="lg" sx={{ py: 0.75 }}>
          <Stack direction="row" spacing={0.75} aria-label="Các part của bộ đề">
            {fullTest.parts.map((item, index) => (
              <Button
                key={item.id}
                size="small"
                variant={partIndex === index ? "contained" : "outlined"}
                aria-pressed={partIndex === index}
                onClick={() => switchPart(index)}
                sx={{ flex: { xs: 1, sm: "0 0 auto" }, textTransform: "none" }}
              >
                Part {index + 1}
              </Button>
            ))}
          </Stack>
        </Container>
      )}

      <Container
        ref={mainRef}
        component="main"
        maxWidth="lg"
        {...highlightRegion}
        onScroll={closeHighlightMenu}
        sx={{
          ...highlightRegion.sx,
          flex: 1, minHeight: 0, overflow: "auto", py: { xs: 1, sm: 1.5 },
          fontSize, lineHeight: 1.45,
          "& p": { my: 0.5 },
          "& ul, & ol": { my: 0.5, pl: 3 },
          "& table": { borderCollapse: "collapse", maxWidth: "100%", mx: "auto" },
          "& td, & th": { border: `1px solid ${ui.border}`, px: 1, py: 0.5 },
          "& img": { display: "block", mx: "auto", maxWidth: "100%", height: "auto", maxHeight: { md: "48dvh" }, objectFit: "contain" },
        }}
      >
        <Stack spacing={1.25}>
          {questionSets.filter((set) => set.questions.length > 0).map((set) => {
            const hasReference = Boolean(set.description?.trim() || set.content?.trim());
            const { bankOptions } = set;
            const usedKeys = new Set(bankOptions.length && !set.reusableOptions ? set.questions.flatMap((question) => {
              const option = question.options.find((item) => item.id === getAnswer(question.id).answer);
              return option ? [answerOptionKey(option)] : [];
            }) : []);
            const availableOptions = bankOptions.filter((option) => !usedKeys.has(answerOptionKey(option)));
            const availableKeys = new Set(availableOptions.map(answerOptionKey));

            function renderBankAnswer(question, answer, inline = false) {
              return (
                <BankAnswer
                  question={question}
                  value={answer.answer}
                  availableKeys={availableKeys}
                  dropProps={answerDropProps(set, question)}
                  dropActive={dropQuestionId === question.id}
                  onFocus={() => setActiveQuestion(question.id)}
                  onChange={(optionId) => setBankAnswer(set, question, optionId)}
                  inline={inline}
                />
              );
            }

            const tableQuestions = set.questionType === "TABLE_SELECTION"
              ? set.questions.filter((question) => question.options.length > 0)
              : [];
            const splitTable = hasReference && tableQuestions.length > 0;
            const splitColumns = bankOptions.length > 0 || splitTable;
            const rowQuestions = set.questions.filter((question) =>
              !set.inlineQuestions.includes(question) && !tableQuestions.includes(question),
            );

            return (
              <Surface component="section" key={set.id} hidden={fullTest && set.partIndex !== partIndex} sx={{ px: splitTable ? { xs: 1.5, md: 3 } : { xs: 1.25, sm: 1.75 }, py: splitTable ? { xs: 1.5, md: 2.5 } : 1 }}>
                <Stack direction="row" justifyContent="center" alignItems="baseline" flexWrap="wrap" gap={1} sx={{ mb: splitTable ? { xs: 1.25, md: 2 } : 0.5 }}>
                  <Typography component="h2" fontSize={15} fontWeight={850}>{set.title || "Câu hỏi"}</Typography>
                  <Typography variant="caption" color={ui.muted}>{set.questionType?.replaceAll("_", " ")}</Typography>
                </Stack>
                <Box sx={{
                  display: "grid",
                  gridTemplateColumns: {
                    xs: "minmax(0, 1fr)",
                    md: splitTable ? "minmax(0, 1.1fr) minmax(0, 0.9fr)" : splitColumns ? "repeat(2, minmax(0, 1fr))" : "minmax(0, 1fr)",
                  },
                  gap: splitTable ? { xs: 1.5, md: 3 } : splitColumns ? 1.5 : 0,
                  alignItems: splitTable ? { xs: "start", md: "center" } : "start",
                }}>
                  <Box sx={{ minWidth: 0 }}>

                    {hasReference && (
                      <Box sx={{ minWidth: 0, mb: splitTable && !rowQuestions.length ? 0 : 1, overflowX: "auto" }}>
                        <ListeningContent html={set.description} />
                        <ListeningContent
                          html={set.content}
                          renderGap={(index) => {
                            const question = set.inlineQuestions[index];
                            if (!question || tableQuestions.includes(question)) return null;

                            const answer = getAnswer(question.id);
                            return (
                              <Box
                                component="span"
                                id={`question-${question.id}`}
                                sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, maxWidth: "100%", my: 0.25, verticalAlign: "middle" }}
                              >
                                <Box component="span" sx={{ minWidth: "2ch", textAlign: "center", fontWeight: 850 }}>{question.number}</Box>
                                {bankOptions.length && question.maxSelections === 1 && question.options.length ? (
                                  renderBankAnswer(question, answer, true)
                                ) : question.options.length ? (
                                  <Select
                                    size="small" displayEmpty value={answer.answer}
                                    inputProps={{ "aria-label": `Đáp án câu ${question.number}` }}
                                    onFocus={() => setActiveQuestion(question.id)}
                                    onChange={(event) => updateAnswer(question.id, { answer: event.target.value })}
                                    renderValue={(value) => question.options.find((option) => option.id === value)?.code || "Chọn"}
                                    sx={{
                                      minWidth: 76, fontSize: "inherit",
                                      bgcolor: "white",
                                      "& .MuiSelect-select": { py: 0.25 },
                                    }}
                                  >
                                    <MenuItem value="">Bỏ chọn</MenuItem>
                                    {question.options.map((option) => (
                                      <MenuItem key={option.id} value={option.id}>{option.label}</MenuItem>
                                    ))}
                                  </Select>
                                ) : (
                                  <Box
                                    component="input" type="text" aria-label={`Đáp án câu ${question.number}`}
                                    autoComplete="off" value={answer.answer}
                                    onFocus={() => setActiveQuestion(question.id)}
                                    onChange={(event) => updateAnswer(question.id, { answer: event.target.value })}
                                    sx={{
                                      width: "12ch", textAlign: "center", px: 0.75, py: 0.25, font: "inherit",
                                      bgcolor: "#fff", border: `1px solid ${activeQuestion === question.id ? ui.primary : ui.border}`,
                                      borderRadius: 1, "&:focus-visible": { outline: `2px solid ${ui.primary}`, outlineOffset: 1 },
                                    }}
                                  />
                                )}
                                <QuestionFlag flagged={answer.flagged} number={question.number} onClick={() => toggleFlag(question.id)} />
                              </Box>
                            );
                          }}
                        />
                      </Box>
                    )}

                    {!!rowQuestions.length && (
                      <Box component="ol" sx={{ listStyle: "none", m: 0, p: 0 }}>
                        {rowQuestions.map((question) => {
                          const answer = getAnswer(question.id);
                          const multiple = question.maxSelections > 1;
                          const selection = multiple && !Array.isArray(answer.answer) ? [] : answer.answer;
                          const atLimit = multiple && selection.length >= question.maxSelections;

                          return (
                            <Box
                              component="li"
                              id={`question-${question.id}`}
                              key={question.id}
                              sx={{
                                display: "grid",
                                gridTemplateColumns: {
                                  xs: "2ch minmax(0, 1fr) minmax(76px, 25%) auto",
                                  sm: bankOptions.length ? "3ch minmax(0, 1fr) minmax(0, 44%) auto" : "3ch minmax(0, 1fr) minmax(0, 27%) auto",
                                },
                                gridTemplateAreas: question.showChoices ? '"number prompt prompt flag" ". answer answer ."' : '"number prompt answer flag"',
                                rowGap: 0.35,
                                alignItems: "center",
                                columnGap: { xs: 0.5, sm: 1.25 },
                                px: { xs: 0.25, sm: 0.75 },
                                py: 0.45,
                                borderBottom: `1px solid ${ui.border}`,
                                "&:last-child": { borderBottom: 0 },
                                "&:focus-within": { bgcolor: "#F5FAFE" },
                              }}
                            >
                              <Box component="span" sx={{ gridArea: "number", textAlign: "center", fontWeight: 850, color: ui.primaryDark }}>
                                {question.number}
                              </Box>
                              <Box sx={{ gridArea: "prompt", minWidth: 0, overflowWrap: "anywhere" }}>
                                <ListeningContent html={question.prompt} />
                              </Box>
                              {question.showChoices && !bankOptions.length && question.options.length ? (
                                <Stack
                                  role="group"
                                  aria-label={`Đáp án câu ${question.number}${multiple ? `, chọn tối đa ${question.maxSelections}` : ""}`}
                                  direction="column"
                                  spacing={0.5}
                                  sx={{ gridArea: "answer", minWidth: 0 }}
                                >
                                  {question.options.map((option) => {
                                    const selected = multiple ? selection.includes(option.id) : selection === option.id;

                                    return (
                                      <Box
                                        key={option.id}
                                        sx={{
                                          display: "flex", alignItems: "flex-start", gap: 0.75,
                                          px: 0.75, py: 0.35, borderRadius: 1,
                                          bgcolor: selected ? ui.primaryLight : "transparent",
                                          lineHeight: 1.35, overflowWrap: "anywhere",
                                        }}
                                      >
                                        <Box
                                          component="input"
                                          type={multiple ? "checkbox" : "radio"}
                                          name={`answer-${question.id}`}
                                          aria-label={option.label}
                                          checked={selected}
                                          disabled={atLimit && !selected}
                                          onFocus={() => setActiveQuestion(question.id)}
                                          onClick={() => {
                                            if (!multiple && selected) updateAnswer(question.id, { answer: "" });
                                          }}
                                          onChange={(event) => {
                                            let value = option.id;
                                            if (multiple) {
                                              value = event.target.checked
                                                ? [...selection, option.id]
                                                : selection.filter((id) => id !== option.id);
                                            }
                                            updateAnswer(question.id, { answer: value });
                                          }}
                                          sx={{
                                            m: 0, mt: 0.2, width: 17, height: 17, flexShrink: 0,
                                            accentColor: ui.primaryDark, cursor: "pointer",
                                          }}
                                        />
                                        <Box component="span" sx={{ minWidth: 0 }}>{option.label}</Box>
                                      </Box>
                                    );
                                  })}
                                </Stack>
                              ) : bankOptions.length && !multiple && question.options.length ? (
                                renderBankAnswer(question, answer)
                              ) : question.options.length ? (
                                <Select
                                  size="small"
                                  fullWidth
                                  displayEmpty
                                  multiple={multiple}
                                  value={selection}
                                  inputProps={{
                                    "aria-label": `Đáp án câu ${question.number}${multiple ? `, chọn tối đa ${question.maxSelections}` : ""}`,
                                  }}
                                  onFocus={() => setActiveQuestion(question.id)}
                                  onChange={(event) => {
                                    const value = event.target.value;
                                    if (!multiple || value.length <= question.maxSelections) {
                                      updateAnswer(question.id, { answer: value });
                                    }
                                  }}
                                  renderValue={(value) => {
                                    const ids = Array.isArray(value) ? value : [value];
                                    const labels = question.options
                                      .filter((option) => ids.includes(option.id))
                                      .map((option) => option.code || option.label);
                                    return labels.join(", ") || (multiple ? `Chọn ${question.maxSelections}` : "Chọn");
                                  }}
                                  sx={{
                                    gridArea: "answer", fontSize: "inherit", minWidth: 0,
                                    "& .MuiSelect-select": { py: 0.5 },
                                  }}
                                >
                                  {!multiple && <MenuItem value="">Bỏ chọn</MenuItem>}
                                  {question.options.map((option) => (
                                    <MenuItem
                                      key={option.id}
                                      value={option.id}
                                      disabled={atLimit && !selection.includes(option.id)}
                                      sx={{ whiteSpace: "normal", overflowWrap: "anywhere", maxWidth: "min(440px, 90vw)" }}
                                    >
                                      {option.label}
                                    </MenuItem>
                                  ))}
                                </Select>
                              ) : (
                                <TextField
                                  size="small"
                                  fullWidth
                                  value={answer.answer}
                                  placeholder="Nhập đáp án"
                                  slotProps={{ htmlInput: { "aria-label": `Đáp án câu ${question.number}` } }}
                                  onFocus={() => setActiveQuestion(question.id)}
                                  onChange={(event) => updateAnswer(question.id, { answer: event.target.value })}
                                  sx={{ gridArea: "answer", "& input": { textAlign: "center", py: 0.5, px: 0.5, fontSize } }}
                                />
                              )}
                              <Box sx={{ gridArea: "flag", display: "flex" }}>
                                <QuestionFlag flagged={answer.flagged} number={question.number} onClick={() => toggleFlag(question.id)} />
                              </Box>
                            </Box>
                          );
                        })}
                      </Box>
                    )}
                  </Box>
                  {!!tableQuestions.length && (
                    <TableSelection
                      questions={tableQuestions}
                      getAnswer={getAnswer}
                      updateAnswer={updateAnswer}
                      toggleFlag={toggleFlag}
                      setActiveQuestion={setActiveQuestion}
                    />
                  )}
                  {!!bankOptions.length && (
                    <Box
                      component="aside"
                      aria-label="Phương án"
                      sx={{
                        bgcolor: "#F5F9FD", border: `1px solid ${ui.border}`, borderRadius: 1.5,
                        px: 1.25, py: 0.75, position: { md: "sticky" }, top: 0,
                      }}
                    >
                      <Typography component="h3" variant="subtitle2" fontWeight={800}>Phương án</Typography>
                      <Typography variant="caption" color={ui.muted} sx={{ display: { xs: "none", md: "block" } }}>
                        Kéo phương án vào ô trả lời.
                      </Typography>
                      <Box component="ul" sx={{ listStyle: "none", "&&": { pl: 0, mb: 0 }, display: "grid", gap: 0.5 }}>
                        {availableOptions.map((option) => (
                          <Box
                            component="li"
                            key={answerOptionKey(option)}
                            draggable
                            onDragStart={(event) => startAnswerDrag(event, set, option)}
                            onDragEnd={finishAnswerDrag}
                            sx={{
                              display: "flex", alignItems: "center", gap: 0.5, bgcolor: "white",
                              border: `1px solid ${ui.border}`, borderRadius: 1, px: 0.5, py: 0.25,
                              overflowWrap: "anywhere", cursor: "grab", "&:active": { cursor: "grabbing" },
                            }}
                          >
                            <Box
                              component="span"
                              aria-hidden="true"
                              sx={{ display: "inline-flex", flexShrink: 0, p: 0.25, color: ui.muted }}
                            >
                              <DragIndicatorRoundedIcon fontSize="small" />
                            </Box>
                            <Box component="span" sx={{ minWidth: 0 }}>{option.label}</Box>
                          </Box>
                        ))}
                      </Box>
                    </Box>
                  )}
                </Box>
              </Surface>
            );
          })}
        </Stack>
      </Container>
      {/* ====================================
          AUDIO PLAYER + NAVIGATOR
      ==================================== */}

      <Box
        sx={{
          flexShrink: 0,
          bgcolor: "rgba(255,255,255,.97)",
          backdropFilter: "blur(14px)",
          borderTop: `1px solid ${ui.border}`,
        }}
      >
        <Container
          maxWidth="lg"
          sx={{
            py: 1,
          }}
        >
          <Surface
            sx={{
              px: {
                xs: 1,
                sm: 2,
              },
              py: 1,
              borderRadius: 2.5,
              boxShadow: "0 4px 18px rgba(15,23,42,.06)",
            }}
          >
            {audioError && <Alert severity="error" sx={{ mb: 1 }}>{audioError}</Alert>}

            {/* Audio progress */}

            <Stack direction="row" alignItems="center" spacing={1}>
              <Typography
                sx={{
                  minWidth: 40,
                  fontSize: 12,
                  fontWeight: 800,
                  color: ui.muted,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {formatTime(current)}
              </Typography>

              <Slider
                value={Math.min(current, duration || 0)}
                disabled={!audioSrc}
                min={0}
                max={duration || 1}
                step={0.1}
                onChange={(_, value) => seekAudio(value)}
                sx={{
                  flex: 1,
                  color: ui.orange,
                  py: 0,
                  "& .MuiSlider-thumb": {
                    width: 13,
                    height: 13,
                  },
                }}
              />

              <Typography
                sx={{
                  minWidth: 40,
                  textAlign: "right",
                  fontSize: 12,
                  fontWeight: 800,
                  color: ui.muted,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {formatTime(duration)}
              </Typography>
            </Stack>

            {/* Audio controls */}

            <Stack
              direction={{
                xs: "row",
                sm: "row",
              }}
              alignItems="center"
              justifyContent="space-between"
              spacing={0.8}
              sx={{
                mt: 0.5,
              }}
            >
              <Stack direction="row" alignItems="center" spacing={0.5}>
                <Tooltip title="Back 5 seconds">
                  <IconButton size="small" onClick={() => skipAudio(-5)}>
                    <Replay5RoundedIcon />
                  </IconButton>
                </Tooltip>

                <IconButton
                  onClick={togglePlay}
                  disabled={!audioSrc}
                  sx={{
                    width: 40,
                    height: 40,
                    bgcolor: ui.orange,
                    color: "#fff",
                    "&:hover": {
                      bgcolor: "#E86635",
                    },
                  }}
                >
                  {playing ? <PauseRoundedIcon /> : <PlayArrowRoundedIcon />}
                </IconButton>

                <Tooltip title="Forward 5 seconds">
                  <IconButton size="small" onClick={() => skipAudio(5)}>
                    <Forward5RoundedIcon />
                  </IconButton>
                </Tooltip>

                <Divider
                  orientation="vertical"
                  flexItem
                  sx={{
                    mx: 0.8,
                  }}
                />

                <VolumeUpRoundedIcon
                  sx={{
                    fontSize: 19,
                    color: ui.muted,
                  }}
                />

                <Slider
                  value={volume}
                  min={0}
                  max={1}
                  step={0.01}
                  onChange={(_, value) => setVolume(value)}
                  sx={{
                    width: 75,
                    color: ui.muted,
                  }}
                />

                <Typography
                  sx={{
                    minWidth: 32,
                    fontSize: 11,
                    color: ui.muted,
                  }}
                >
                  {Math.round(volume * 100)}%
                </Typography>
              </Stack>

              {/* Playback speed */}

              <Stack direction="row" alignItems="center" spacing={1}>
                <Typography
                  sx={{
                    fontSize: 12,
                    fontWeight: 800,
                    color: ui.muted,
                  }}
                >
                  Speed
                </Typography>

                <FormControl size="small">
                  <Select
                    value={speed}
                    onChange={(e) => setSpeed(Number(e.target.value))}
                    sx={{
                      borderRadius: 2,
                      fontSize: 13,
                      fontWeight: 800,
                      minWidth: 85,
                      height: 32,
                    }}
                  >
                    {[0.75, 1, 1.25, 1.5, 1.75, 2].map((value) => (
                      <MenuItem key={value} value={value}>
                        {value}x
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Stack>
            </Stack>
          </Surface>

          {/* Question navigator */}

          <Stack
            direction="row"
            alignItems="center"
            spacing={0.6}
            sx={{
              pt: 0.9,
              pb: 0.2,
              overflowX: "auto",
              "&::-webkit-scrollbar": {
                height: 4,
              },
            }}
          >
            <Typography
              sx={{
                fontSize: 11,
                fontWeight: 900,
                color: ui.muted,
                mr: 0.5,
                whiteSpace: "nowrap",
              }}
            >
              CÂU HỎI
            </Typography>

            {questionGroups.map((group, index) => (
              <Stack
                key={fullTest?.parts[index].id ?? part.id}
                direction="row"
                spacing={fullTest ? 0.25 : 0.6}
                role={fullTest ? "group" : undefined}
                aria-label={fullTest ? `Part ${index + 1}, câu ${index * 10 + 1}–${(index + 1) * 10}` : undefined}
                sx={fullTest ? {
                  flexShrink: 0,
                  p: 0.4,
                  borderRadius: 1.5,
                  border: `1px solid ${index === partIndex ? ui.primary : ui.border}`,
                } : undefined}
              >
                {group.flatMap((question) => {
                  const answer = getAnswer(question.id);
                  const isActive = activeQuestion === question.id;
                  return Array.from({ length: question.slotCount }, (_, slot) => {
                    const number = question.number + slot;
                    const isAnswered = slot < answeredSlots(answer.answer);
                    return (
                      <Button
                        key={number}
                        onClick={() => jumpToQuestion(question.id, index)}
                        aria-current={isActive && slot === 0 ? "step" : undefined}
                        aria-label={`Câu ${number}${isAnswered ? ", đã trả lời" : ""}`}
                        sx={{
                          position: "relative",
                          minWidth: fullTest ? 24 : 30,
                          width: fullTest ? 24 : 30,
                          height: 30,
                          p: 0,
                          borderRadius: 1.8,
                          fontSize: 12,
                          fontWeight: 900,
                          color: isAnswered ? ui.primaryDark : ui.muted,
                          bgcolor: isActive ? ui.primaryLight : isAnswered ? "#F0F9FF" : "#F1F5F9",
                          border: isActive ? `1px solid ${ui.primary}` : "1px solid transparent",
                          "&:hover": { bgcolor: ui.primaryLight },
                        }}
                      >
                        {number}
                        {answer.flagged && (
                          <Box sx={{ position: "absolute", top: -3, right: -3, width: 8, height: 8, borderRadius: "50%", bgcolor: ui.warning, border: "1px solid white" }} />
                        )}
                      </Button>
                    );
                  });
                })}
              </Stack>
            ))}
          </Stack>
        </Container>

        {/* Audio element */}

        <audio
          ref={audioRef}
          src={audioSrc}
          preload="metadata"
          onLoadedMetadata={(event) => {
            const audio = event.currentTarget;
            setDuration(audio.duration || 0);
            const position = audioPositions.current[partIndex];
            if (position > 0 && position < audio.duration) audio.currentTime = position;
          }}
          onTimeUpdate={(e) => setCurrent(e.currentTarget.currentTime || 0)}
          onPlay={() => {
            setAudioError("");
            setPlaying(true);
          }}
          onError={() => setAudioError("Không tải được audio của bài nghe.")}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            setPlaying(false);
            if (fullTest && partIndex + 1 < fullTest.parts.length) {
              audioPositions.current[partIndex + 1] = 0;
              switchPart(partIndex + 1, true);
            }
          }}
          style={{
            display: "none",
          }}
        />
      </Box>

      {/* ====================================
          NOTES DRAWER
      ==================================== */}

      <Drawer
        anchor="right"
        open={tool === "note"}
        onClose={() => setTool(null)}
      >
        <Box
          sx={{
            width: {
              xs: "100vw",
              sm: 400,
            },
            p: 2.5,
          }}
        >
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
          >
            <Typography variant="h6" fontWeight={900}>
              My Notes
            </Typography>

            <IconButton onClick={() => setTool(null)}>
              <CloseRoundedIcon />
            </IconButton>
          </Stack>

          <Typography
            sx={{
              mt: 0.5,
              fontSize: 13,
              color: ui.muted,
            }}
          >
            Write down important information while listening.
          </Typography>

          <TextField
            fullWidth size="small" multiline minRows={2}
            label={`Ghi chú câu ${activeItem.number}`}
            value={activeAnswer.note}
            onChange={(event) => updateAnswer(activeItem.id, { note: event.target.value })}
            sx={{ mt: 2 }}
          />

          <TextField
            multiline
            minRows={14}
            fullWidth
            value={globalNote}
            onChange={(e) => setGlobalNote(e.target.value)}
            placeholder="Write your notes here..."
            sx={{
              mt: 2,
              "& .MuiOutlinedInput-root": {
                borderRadius: 2,
              },
            }}
          />
        </Box>
      </Drawer>

      {/* ====================================
          DICTIONARY DRAWER
      ==================================== */}

      <Drawer
        anchor="right"
        open={tool === "dict"}
        onClose={() => setTool(null)}
      >
        <Box
          sx={{
            width: {
              xs: "100vw",
              sm: 400,
            },
            p: 2.5,
          }}
        >
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
          >
            <Typography variant="h6" fontWeight={900}>
              Dictionary
            </Typography>

            <IconButton onClick={() => setTool(null)}>
              <CloseRoundedIcon />
            </IconButton>
          </Stack>

          <TextField
            fullWidth
            value={dictionaryWord}
            onChange={(e) => setDictionaryWord(e.target.value)}
            placeholder="Enter a word..."
            sx={{
              mt: 2,
              "& .MuiOutlinedInput-root": {
                borderRadius: 2,
              },
            }}
          />

          <Button
            fullWidth
            variant="contained"
            onClick={() => {
              if (dictionaryWord.trim()) {
                window.open(
                  `https://dictionary.cambridge.org/dictionary/english/${encodeURIComponent(
                    dictionaryWord.trim(),
                  )}`,
                  "_blank",
                  "noopener,noreferrer",
                );
              }
            }}
            sx={{
              mt: 1.5,
              bgcolor: ui.primary,
              fontWeight: 850,
              boxShadow: "none",
              "&:hover": {
                bgcolor: ui.primaryDark,
                boxShadow: "none",
              },
            }}
          >
            Look up
          </Button>

          <Typography
            sx={{
              mt: 2,
              fontSize: 13,
              color: ui.muted,
            }}
          >
            Dictionary results will open in Cambridge Dictionary.
          </Typography>
        </Box>
      </Drawer>

      {/* ====================================
          SETTINGS DIALOG
      ==================================== */}

      <Dialog
        open={!started}
        disableEscapeKeyDown
        aria-labelledby="listening-start-title"
        aria-describedby="listening-start-description"
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle id="listening-start-title" fontWeight={900}>
          Bắt đầu bài Listening
        </DialogTitle>
        <DialogContent>
          <Typography id="listening-start-description">
            {fullTest
              ? "Thời gian áp dụng cho cả bốn part. Audio Part 1 tự phát khi bắt đầu."
              : "Khi bấm Làm bài, đồng hồ sẽ bắt đầu đếm ngược và audio sẽ tự phát."}
          </Typography>
          <PracticeTimeField value={durationInput} onChange={setDurationDraft} />
        </DialogContent>
        <DialogActions>
          <Button autoFocus variant="contained" onClick={startTest} disabled={!isValidPracticeMinutes(durationInput)} sx={{ textTransform: "none" }}>
            Làm bài
          </Button>
        </DialogActions>
      </Dialog>

      {timerOpen && started && timeLeft > 0 && (
        <PracticeTimeDialog minutes={minutes} onExtend={extend} onClose={() => setTimerOpen(false)} />
      )}

      <Dialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle fontWeight={900}>Settings</DialogTitle>

        <DialogContent>
          <Typography
            sx={{
              mt: 1,
              fontWeight: 800,
            }}
          >
            Question font size: {fontSize}px
          </Typography>

          <Slider
            value={fontSize}
            min={13}
            max={22}
            step={1}
            onChange={(_, value) => setFontSize(value)}
            sx={{
              mt: 1,
              color: ui.primary,
            }}
          />

          <Divider sx={{ my: 2 }} />

          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
          >
            <Typography fontWeight={700}>Highlight mode</Typography>

            <Switch
              checked={highlightOn && canHighlight}
              disabled={!canHighlight}
              slotProps={{ input: { "aria-label": "Highlight mode" } }}
              onChange={(event) => {
                setHighlightOn(event.target.checked);
                closeHighlightMenu();
              }}
              sx={{
                "& .MuiSwitch-switchBase.Mui-checked": {
                  color: ui.primary,
                },
                "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track": {
                  bgcolor: ui.primary,
                },
              }}
            />
          </Stack>
          <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
            <Button startIcon={<NotesRoundedIcon />} onClick={() => {
              setSettingsOpen(false);
              setTool("note");
            }}>Ghi chú</Button>
            <Button startIcon={<MenuBookRoundedIcon />} onClick={() => {
              setSettingsOpen(false);
              setTool("dict");
            }}>Từ điển</Button>
          </Stack>
        </DialogContent>

        <DialogActions>
          <Button
            onClick={() => setSettingsOpen(false)}
            sx={{
              color: ui.primaryDark,
              fontWeight: 850,
            }}
          >
            Close
          </Button>
        </DialogActions>
      </Dialog>

      {/* ====================================
          SUBMIT CONFIRMATION
      ==================================== */}

      <Dialog
        open={submitOpen}
        onClose={() => setSubmitOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle fontWeight={900}>Kiểm tra đáp án?</DialogTitle>

        <DialogContent>
          <Typography color={ui.muted}>
            You have answered <b>{answeredCount}</b> out of{" "}
            <b>{questionCount}</b> questions.
          </Typography>

          <Box
            sx={{
              mt: 2,
              p: 2,
              borderRadius: 2,
              bgcolor: ui.primaryLight,
            }}
          >
            <Stack
              direction="row"
              justifyContent="space-between"
              sx={{ mb: 1 }}
            >
              <Typography fontSize={13}>Answered</Typography>

              <Typography fontSize={13} fontWeight={900} color={ui.primaryDark}>
                {answeredCount}
              </Typography>
            </Stack>

            <Stack
              direction="row"
              justifyContent="space-between"
              sx={{ mb: 1 }}
            >
              <Typography fontSize={13}>Unanswered</Typography>

              <Typography fontSize={13} fontWeight={900}>
                {unansweredCount}
              </Typography>
            </Stack>

            <Stack direction="row" justifyContent="space-between">
              <Typography fontSize={13}>Flagged</Typography>

              <Typography fontSize={13} fontWeight={900}>
                {flaggedCount}
              </Typography>
            </Stack>
          </Box>

          {unansweredCount > 0 && (
            <Typography
              sx={{
                mt: 1.5,
                fontSize: 13,
                color: "#B45309",
              }}
            >
              You still have {unansweredCount} unanswered questions.
            </Typography>
          )}
        </DialogContent>

        <DialogActions
          sx={{
            p: 2,
          }}
        >
          <Button
            onClick={() => setSubmitOpen(false)}
            sx={{
              color: ui.muted,
              fontWeight: 800,
            }}
          >
            Continue test
          </Button>

          <Button
            variant="contained"
            onClick={submitTest}
            sx={{
              bgcolor: ui.primary,
              fontWeight: 850,
              boxShadow: "none",
              "&:hover": {
                bgcolor: ui.primaryDark,
                boxShadow: "none",
              },
            }}
          >
            Kiểm tra đáp án
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
