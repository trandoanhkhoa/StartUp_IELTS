import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { PracticeNotice, usePracticeAttempt } from "../shared/PracticeProgress.jsx";
import { practiceAttemptPath } from "@/api/user_api/studentPracticeApi.js";
import useSavedPracticeResult from "../shared/useSavedPracticeResult.js";
import VocabularyLookup from "./VocabularyLookup.jsx";
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  Alert, AppBar, Box, Button, Checkbox, Container, Dialog, DialogActions, DialogContent, DialogTitle,
  FormControlLabel, IconButton, MenuItem, Paper, Radio, RadioGroup, Select, Stack, TextField, Tooltip, Typography,
} from "@mui/material";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import DragIndicatorRoundedIcon from "@mui/icons-material/DragIndicatorRounded";
import FindInPageOutlinedIcon from "@mui/icons-material/FindInPageOutlined";
import userApi from "@/api/user_api/userApi.jsx";
import ListeningContent from "../shared/ListeningContent.jsx";
import useTextHighlight from "../shared/useTextHighlight.jsx";
import usePracticeTimer, { isValidPracticeMinutes } from "../js/usePracticeTimer.js";
import { PracticeTimeDialog, PracticeTimeField } from "../shared/PracticeTimeControls.jsx";
import { formatTime } from "../js/listeningMedia.js";
import { findReadingRanges, readingLocationHighlight } from "../js/readingLocate.js";

function lookupSelection(range, term) {
  const node = range.startContainer;
  const block = (node.parentElement?.closest("p,li,td,h2,h3,article") ?? node.parentElement);
  let context = "";
  if (block?.contains(range.endContainer) && term.length < 600) {
    const before = range.cloneRange();
    before.selectNodeContents(block);
    before.setEnd(range.startContainer, range.startOffset);
    const start = before.toString().length;
    const text = block.textContent;
    const end = start + range.toString().length;
    const left = text.slice(0, start).split(/[.!?\n]/).pop();
    const right = text.slice(end).match(/^[^.!?\n]*[.!?]?/)[0];
    const sentence = (left + term + right).replace(/\s+/g, " ").trim();
    if (sentence !== term && sentence.length <= 600) context = sentence;
  }
  return { term, context };
}

function prepareParts(parts) {
  let number = 1;
  return parts.map((part) => ({
    ...part,
    questionSets: part.questionSets.map((set) => ({
      ...set,
      questions: set.questions.map((question) => {
        const multiple = [set.type, question.type].some((type) => type?.includes("MULTIPLE_CHOICE_MANY"));
        const slots = multiple ? Math.max(2, set.maxSelections ?? 0) : 1;
        const firstNumber = number;
        const label = slots === 1 ? String(number) : `${number}–${number + slots - 1}`;
        number += slots;
        const options = question.options.length ? question.options : set.options;
        return { ...question, options, slots, label, firstNumber, choice: multiple || /CHOICE/.test(`${set.type} ${question.type}`) };
      }),
    })),
  }));
}

function optionLabel(option) {
  return [option.code, option.text !== option.code && option.text].filter(Boolean).join(". ");
}

function correctValues(question) {
  const explicit = [...(question.correctAnswers ?? []), question.correctAnswer].filter((item) => String(item ?? "").trim());
  return [...new Set(explicit.length ? explicit : question.options.filter((option) => option.correct).map((option) => option.code ?? option.text))];
}

const normalize = (value) => String(value ?? "").trim().replace(/\s+/g, " ").toLocaleLowerCase();

function gradeReadingAnswer(question, value) {
  const correct = correctValues(question);
  const submitted = (Array.isArray(value) ? value : [value]).filter((item) => normalize(item));
  const accepted = new Set(correct.map(normalize));
  const results = submitted.map((item) => accepted.size
    ? accepted.has(normalize(item)) ? "correct" : "incorrect"
    : undefined);
  const isCorrect = results.length > 0 && results.every((result) => result === "correct") &&
    (question.slots === 1 || submitted.length === accepted.size);
  return { correct, submitted, results, isCorrect };
}

const minReadingPane = 25;
const maxReadingPane = 75;

function clampReadingPane(value) {
  return Math.max(minReadingPane, Math.min(maxReadingPane, Math.round(value)));
}

function ReadingSplitHandle({ value, onChange }) {
  const drag = useRef(null);

  function startDrag(event) {
    if (event.button !== 0) return;
    const width = event.currentTarget.parentElement.clientWidth - event.currentTarget.offsetWidth;
    if (width <= 0) return;
    event.preventDefault();
    drag.current = { id: event.pointerId, x: event.clientX, width, value };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.focus({ preventScroll: true });
  }

  function moveDrag(event) {
    const current = drag.current;
    if (current?.id !== event.pointerId) return;
    onChange(clampReadingPane(current.value + (event.clientX - current.x) * 100 / current.width));
  }

  function stopDrag(event) {
    if (drag.current?.id === event.pointerId) drag.current = null;
  }

  function handleKey(event) {
    const step = event.shiftKey ? 10 : 5;
    const positions = {
      ArrowLeft: value - step, ArrowRight: value + step, Home: minReadingPane, End: maxReadingPane,
    };
    if (!Object.hasOwn(positions, event.key)) return;
    event.preventDefault();
    onChange(clampReadingPane(positions[event.key]));
  }

  return (
    <Box
      role="separator"
      aria-label="Chỉnh chiều rộng bài đọc"
      aria-orientation="vertical"
      aria-controls="reading-passage-panel"
      aria-valuemin={minReadingPane}
      aria-valuemax={maxReadingPane}
      aria-valuenow={value}
      aria-valuetext={`Bài đọc ${value}%`}
      tabIndex={0}
      onKeyDown={handleKey}
      onPointerDown={startDrag}
      onPointerMove={moveDrag}
      onPointerUp={stopDrag}
      onPointerCancel={stopDrag}
      onLostPointerCapture={stopDrag}
      sx={{
        display: { xs: "none", md: "flex" }, position: "relative", justifyContent: "center", alignItems: "center",
        color: "primary.dark", cursor: "col-resize", touchAction: "none", userSelect: "none",
        "&::before": { content: '""', position: "absolute", inset: "0 auto", width: "1px", bgcolor: "divider" },
        "&:hover, &:focus-visible": { bgcolor: "#E0F2FE", outline: "none" },
      }}
    >
      <Box component="span" sx={{
        position: "relative", display: "grid", placeItems: "center", width: 16, height: 34,
        border: "1px solid", borderColor: "divider", borderRadius: 2, bgcolor: "background.paper",
      }}>
        <DragIndicatorRoundedIcon fontSize="small" />
      </Box>
    </Box>
  );
}

function readingLocateTargets(question) {
  const snippets = question.locateInfo?.readingSnippets ?? [];
  const correct = correctValues(question).map(normalize);
  const optionTexts = question.options.filter((option) => option.correct || correct.includes(normalize(option.code)))
    .map((option) => option.text);
  const alternatives = [...correct, ...optionTexts].filter((value) =>
    typeof value === "string" && value.trim().length >= 3 &&
    !/^(true|false|yes|no|not given|not stated|[ivxlcdm]+)$/i.test(value.trim()),
  );
  return { snippets, alternatives };
}

function ReadingAnswer({ question, value, review, inline, onChange }) {
  const name = `Đáp án câu ${question.label}`;

  if (review) {
    const { correct, submitted, isCorrect } = gradeReadingAnswer(question, value);
    if (inline && !question.options.length) {
      return (
        <Box component="span" sx={{ borderBottom: "1px solid", borderColor: "text.secondary", px: 0.5, overflowWrap: "anywhere" }}>
          {!isCorrect && (
            <Box component="span" sx={{ color: "error.dark" }}>
              {submitted.length ? <del>{submitted.join(" / ")}</del> : "Bỏ trống"} →{" "}
            </Box>
          )}
          <Box component="span" sx={{ color: "success.dark", fontWeight: 700 }}>{correct.join(" / ") || "—"}</Box>
        </Box>
      );
    }
    return (
      <Box component="span" sx={{ display: "inline-block", mx: inline ? 0.5 : 0, overflowWrap: "anywhere" }}>
        <Typography component="span" variant="body2" color="success.dark" fontWeight={800}>
          {inline ? correct.join(" / ") || "—" : `Đáp án: ${correct.join(" / ") || "—"}`}
        </Typography>
        <Typography component="span" variant="body2" sx={{ display: "block" }} color={isCorrect ? "text.secondary" : "error.dark"}>
          {submitted.length ? `Bạn trả lời: ${submitted.join(" / ")}` : "Bạn chưa trả lời"}
        </Typography>
      </Box>
    );
  }

  if (!question.options.length) {
    if (inline) {
      return (
        <TextField variant="standard" value={value ?? ""} autoComplete="off"
          onChange={(event) => onChange(event.target.value)}
          slotProps={{ htmlInput: { "aria-label": name, spellCheck: false } }}
          sx={{
            width: { xs: "12ch", sm: "15ch" }, minWidth: 0,
            "& input": { textAlign: "center", fontWeight: 600, py: 0.625 },
            "&:focus-within": { bgcolor: "action.hover" },
          }} />
      );
    }
    return <TextField size="small" value={value ?? ""} onChange={(event) => onChange(event.target.value)}
      slotProps={{ htmlInput: { "aria-label": name } }} sx={{ width: 220, maxWidth: "100%" }} />;
  }

  if (question.choice && !inline) {
    if (question.slots > 1) {
      const selected = Array.isArray(value) ? value : [];
      return (
        <Stack role="group" aria-label={name}>
          {question.options.map((option, index) => {
            const code = option.code ?? option.text;
            const checked = selected.includes(code);
            return <FormControlLabel key={index} label={optionLabel(option)} control={<Checkbox size="small" checked={checked}
              disabled={!checked && selected.length >= question.slots}
              onChange={() => onChange(checked ? selected.filter((item) => item !== code) : [...selected, code])} />} />;
          })}
        </Stack>
      );
    }
    return (
      <RadioGroup aria-label={name} name={`reading-answer-${question.id}`} value={value ?? ""} onChange={(event) => onChange(event.target.value)}>
        {question.options.map((option, index) => <FormControlLabel key={index} value={option.code ?? option.text} control={<Radio size="small" />} label={optionLabel(option)} />)}
      </RadioGroup>
    );
  }

  return (
    <Select size="small" displayEmpty value={value ?? ""} inputProps={{ "aria-label": name }}
      onChange={(event) => onChange(event.target.value)}
      renderValue={(choice) => choice || "Chọn"} sx={{ minWidth: 88, mx: inline ? 0.5 : 0 }}>
      <MenuItem value="">Bỏ chọn</MenuItem>
      {question.options.map((option, index) => <MenuItem key={index} value={option.code ?? option.text} sx={{ whiteSpace: "normal" }}>{optionLabel(option)}</MenuItem>)}
    </Select>
  );
}

function ReadingQuestionSet({ set, answers, review, onAnswer, onInspectAnswer, locatedId, explanation }) {
  const labels = set.options.map((option) => normalize(optionLabel(option)));
  const hideOptionList = labels.length === 3 && labels.includes("not given") && (
    (labels.includes("true") && labels.includes("false")) ||
    (labels.includes("yes") && labels.includes("no"))
  );
  const gapCount = set.content ? new DOMParser().parseFromString(set.content, "text/html").querySelectorAll(".gap-placeholder").length : 0;
  const renderQuestion = (question, inline = false) => {
    const gap = inline && !question.options.length;
    const targets = review ? readingLocateTargets(question) : null;
    const canLocate = Boolean(targets && (targets.snippets.length || targets.alternatives.length));
    const hasExplanation = Boolean(review && question.explanation?.trim());
    const open = explanation?.id === question.id;
    const actionLabel = canLocate && hasExplanation
      ? "Định vị và xem giải thích"
      : canLocate ? "Định vị đáp án" : "Xem giải thích";
    const numberBadge = (
      <Box component="span" sx={{
        display: "grid", placeItems: "center", flexShrink: 0, width: 32, height: 32,
        borderRadius: "50%", fontSize: "0.875rem", fontWeight: 700,
        bgcolor: "#E2F6EB", color: "#126640",
        ".MuiBox-root:focus-within > &": { bgcolor: "primary.main", color: "primary.contrastText" },
      }}>{question.label}</Box>
    );

    return (
      <Box component={inline ? "span" : "div"} id={`reading-question-${question.id}`} key={question.id}
        sx={inline ? {
          display: "inline-flex", alignItems: "center", verticalAlign: "middle", gap: 0.75,
          ...(gap ? { mx: 0.5, my: 0.5, maxWidth: "calc(100% - 8px)" } : { my: 0.4 }),
        } : { py: 1, borderTop: "1px solid", borderColor: "divider" }}>
        {inline ? numberBadge : (
          <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1, mb: 0.75 }}>
            {numberBadge}
            <Box sx={{ minWidth: 0, pt: 0.5 }}>
              <ListeningContent html={question.text || question.title} />
            </Box>
          </Box>
        )}
        <ReadingAnswer question={question} value={answers[question.id]} review={review} inline={inline}
          onChange={(value) => onAnswer(question.id, value)} />
        {(canLocate || hasExplanation) && (
          <Tooltip title={actionLabel}>
            <IconButton size="small" color={open || locatedId === question.id ? "primary" : "default"}
              aria-label={actionLabel + " câu " + question.label}
              aria-expanded={hasExplanation ? open : undefined}
              aria-controls={open ? "reading-explanation" : undefined}
              onClick={() => onInspectAnswer(question, canLocate ? targets : null)}
              sx={{ ml: 0.5, verticalAlign: "middle" }}>
              <FindInPageOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
      </Box>
    );
  };

  return (
    <Paper component="section" variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 2, overflowX: "auto" }}>
      <Typography component="h2" variant="subtitle1" fontWeight={850}>{set.title || "Câu hỏi"}</Typography>
      <ListeningContent html={set.description} />
      {!!set.options.length && !hideOptionList && (
        <Stack component="ul" spacing={0.25} sx={{ bgcolor: "#F1F5F9", borderRadius: 1, px: 2, py: 1, listStyle: "none" }}>
          {set.options.map((option, index) => <Box component="li" key={index}>{optionLabel(option)}</Box>)}
        </Stack>
      )}
      <Box sx={gapCount ? {
        mt: 1.5, lineHeight: 1.8,
        "& ul, & ol": { pl: 3, my: 0.75, listStyleType: "revert" },
        "& li": { pl: 0.5, mb: 0.5 },
        "& p + p": { mt: 0.75 },
      } : undefined}>
        <ListeningContent html={set.content} renderGap={(index) => set.questions[index] && renderQuestion(set.questions[index], true)} />
      </Box>
      {set.questions.slice(gapCount).map((question) => renderQuestion(question))}
      {review && set.explanation && <ListeningContent html={set.explanation} />}
    </Paper>
  );
}

export default function ReadingTestPage() {
  const { id } = useParams();
  const { pathname, state } = useLocation();
  const saved = useSavedPracticeResult();
  const [params] = useSearchParams();
  const review = pathname.endsWith("/review");
  const section = params.has("part") ? Number(params.get("part")) : null;
  if (!id) return <Navigate to="/reading" replace />;
  if (review && saved.loading) return <Typography role="status">Đang tải lượt làm…</Typography>;
  if (review && saved.error) return <Alert severity="info">Không tìm thấy lượt làm trong tài khoản của bạn.</Alert>;
  return <ReadingLoader key={`${id}:${section}:${review}`} id={id} section={section} review={review} submitted={saved.requested ? saved.result?.answers : state?.answers} initialPaneWidth={state?.paneWidth} />;
}

function ReadingLoader({ id, section, review, submitted, initialPaneWidth }) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    userApi.getReadingTest(id, review, controller.signal).then(({ data }) => {
      if (controller.signal.aborted) return;
      const prepared = prepareParts(data.parts);
      const parts = section == null ? prepared : prepared.filter((part) => part.section === section);
      setResult(parts.length ? { ...data, parts } : { error: "Không tìm thấy passage." });
    }).catch(() => {
      if (!controller.signal.aborted) setResult({ error: "Không tải được bài Reading." });
    });
    return () => controller.abort();
  }, [id, review, section, attempt]);

  if (!result || result.error) {
    return (
      <Container maxWidth="sm" sx={{ py: 5 }}>
        {result?.error
          ? <Alert severity="error" action={<Button onClick={() => { setResult(null); setAttempt((value) => value + 1); }}>Thử lại</Button>}>{result.error}</Alert>
          : <Typography role="status">Đang tải bài Reading…</Typography>}
        <Button component={Link} to={section == null ? "/reading-full-tests" : "/reading"}>Danh sách Reading</Button>
      </Container>
    );
  }
  return <ReadingSession test={result} section={section} review={review} submitted={submitted} initialPaneWidth={initialPaneWidth} />;
}

function ReadingSession({ test, section, review, submitted, initialPaneWidth }) {
  const navigate = useNavigate();
  const [active, setActive] = useState(0);
  const [paneWidth, setPaneWidth] = useState(() => clampReadingPane(initialPaneWidth ?? 50));
  const [activeSlot, setActiveSlot] = useState(null);
  const pendingQuestion = useRef(null);
  const { started, minutes, remaining, start, extend } =
    usePracticeTimer(section == null ? test.minutes : test.parts[0].minutes, submit);
  const practice = usePracticeAttempt("reading", test.id, section ?? 0, started && !review);
  const [durationDraft, setDurationDraft] = useState(null);
  const [timerOpen, setTimerOpen] = useState(false);
  const durationInput = durationDraft ?? String(minutes);
  const [lookup, setLookup] = useState(null);
  const { regionHandlers, menu: highlightMenu, closeMenu: closeHighlightMenu } =
    useTextHighlight("reading-highlight", (started || review) && !lookup,
      (range, term) => setLookup(lookupSelection(range, term)));
  const [confirm, setConfirm] = useState(false);
  const [answers, setAnswers] = useState(submitted ?? {});
  const [locatedId, setLocatedId] = useState(null);
  const [locateMessage, setLocateMessage] = useState("");
  const [explanation, setExplanation] = useState(null);
  const passageRef = useRef(null);
  const questionRef = useRef(null);
  const part = test.parts[active];
  const mountedParts = review ? [part] : test.parts;
  const questions = part.questionSets.flatMap((set) => set.questions);
  const isFull = section == null && test.parts.length === 3;
  const allSlots = isFull || review ? test.parts.flatMap((item, index) => item.questionSets.flatMap((set) =>
    set.questions.flatMap((question) => {
      const answer = answers[question.id];
      const grades = review ? gradeReadingAnswer(question, answer).results : [];
      return Array.from({ length: question.slots }, (_, offset) => ({
        id: question.id,
        number: question.firstNumber + offset,
        partIndex: index,
        result: grades[offset],
        answered: Array.isArray(answer) ? offset < answer.length : Boolean(normalize(answer)),
      }));
    }),
  )) : [];
  const groups = isFull ? [[1, 13], [14, 26], [27, 40]].map(([start, end]) => ({
    label: `Câu ${start}–${end}`,
    slots: allSlots.filter(({ number }) => number >= start && number <= end),
  })) : [{ slots: allSlots }];
  const originalPath = `/reading-test/${test.id}`;
  const cataloguePath = section == null ? "/reading-full-tests" : "/reading";
  const search = section == null ? "" : `?part=${section}`;

  function submit() {
    setConfirm(false);
    practice.complete({ answers }, (attemptId) => {
      navigate(practiceAttemptPath({ kind: "reading", exerciseId: test.id, section }, attemptId), { state: { answers, paneWidth } });
    });
  }

  useEffect(() => () => window.CSS?.highlights?.delete(readingLocationHighlight), []);

  function clearLocation() {
    window.CSS?.highlights?.delete(readingLocationHighlight);
    passageRef.current?.querySelectorAll("[data-reading-located]").forEach((element) =>
      element.removeAttribute("data-reading-located"),
    );
    setLocatedId(null);
    setLocateMessage("");
  }

  function locateAnswer(id, { snippets, alternatives }) {
    const passage = passageRef.current;
    if (!passage) return;
    clearLocation();
    const ranges = findReadingRanges(passage, snippets, alternatives);
    if (!ranges.length) {
      setLocateMessage("Không tìm thấy đoạn tương ứng trong bài đọc.");
      return;
    }

    if (window.CSS?.highlights && typeof window.Highlight === "function") {
      window.CSS.highlights.set(readingLocationHighlight, new window.Highlight(...ranges));
    } else {
      for (const range of ranges) {
        range.startContainer.parentElement?.closest("p,li,h1,h2,h3,h4,td,div")
          ?.setAttribute("data-reading-located", "true");
      }
    }
    setLocatedId(id);
    ranges[0].startContainer.parentElement?.scrollIntoView({ block: "center" });
  }

  function inspectAnswer(question, targets) {
    setExplanation(question.explanation?.trim() ? question : null);
    if (targets) {
      locateAnswer(question.id, targets);
    } else {
      clearLocation();
    }
  }

  function switchPart(index) {
    setExplanation(null);
    setActiveSlot(null);
    closeHighlightMenu();
    clearLocation();
    setActive(index);
    passageRef.current?.scrollTo({ top: 0 });
    questionRef.current?.scrollTo({ top: 0 });
  }

  function focusQuestion(id) {
    const target = document.getElementById(`reading-question-${id}`);
    target?.scrollIntoView({ block: "nearest" });
    target?.querySelector('input:not([aria-hidden]), [role="combobox"]')?.focus({ preventScroll: true });
  }

  useLayoutEffect(() => {
    if (pendingQuestion.current == null) return;
    focusQuestion(pendingQuestion.current);
    pendingQuestion.current = null;
  }, [active]);

  function jumpToSlot(slot) {
    if (slot.partIndex !== active) {
      pendingQuestion.current = slot.id;
      switchPart(slot.partIndex);
    } else {
      focusQuestion(slot.id);
    }
    setActiveSlot(slot.number);
  }

  const panel = {
    minWidth: 0, minHeight: 0, overflowY: { md: "auto" }, p: { xs: 1.5, md: 2 },
    "& img": { maxWidth: "100%", height: "auto" },
    "& table": { borderCollapse: "collapse" }, "& td, & th": { border: "1px solid #CBD5E1", p: 0.75 },
    "& p": { my: 1 },
    userSelect: "text",
    "& ::highlight(reading-highlight)": { backgroundColor: "#FFEB3B", color: "#0F172A" },
  };

  return (
    <Box data-review-vocabulary={review ? "" : undefined} sx={{ bgcolor: "#F6F8FC", minHeight: "100dvh", height: { md: "100dvh" }, display: "flex", flexDirection: "column" }}>
      <PracticeNotice notice={practice.notice} closeNotice={practice.closeNotice} />
      {lookup && <VocabularyLookup query={lookup} exerciseId={test.id} section={section ?? 0} onClose={() => setLookup(null)} />}
      {highlightMenu}
      <AppBar position="static" color="inherit" elevation={0} sx={{ borderBottom: "1px solid #E2E8F0" }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{ p: { xs: 1, md: 1.5 } }}>
          <Box>
            <Button component={Link} to={cataloguePath} size="small" variant="outlined"
              startIcon={<ArrowBackRoundedIcon />} sx={{ textTransform: "none", fontWeight: 700 }}>
              Quay lại
            </Button>
            <Typography component="h1" fontWeight={850}>{review ? `Đáp án · ${test.title}` : test.title}</Typography>
          </Box>
          {review ? <Button component={Link} to={originalPath + search}>Làm lại</Button> : (
            <Stack direction="row" spacing={1} alignItems="center">
              <Button
                size="small"
                disabled={!started || remaining === 0}
                aria-label={`Chỉnh thời gian, còn ${formatTime(remaining)}`}
                title="Chỉnh thời gian"
                onClick={() => setTimerOpen(true)}
                sx={{ minWidth: 0, borderRadius: 2, fontVariantNumeric: "tabular-nums", bgcolor: "#F1F5F9" }}
              >
                {formatTime(remaining)}
              </Button>
              <Button variant="contained" onClick={() => setConfirm(true)}>Nộp bài</Button>
            </Stack>
          )}
        </Stack>
      </AppBar>
      {test.parts.length > 1 && (
        <Stack direction="row" spacing={1} sx={{ p: 1 }}>
          {test.parts.map((item, index) => (
            <Button size="small" key={item.id} onClick={() => switchPart(index)} aria-pressed={index === active}
              variant={index === active ? "contained" : "outlined"}>Passage {item.section}</Button>
          ))}
        </Stack>
      )}
      <Box component="main" sx={{
        flex: 1, minHeight: 0, display: "grid", rowGap: 1,
        gridTemplateColumns: { md: `minmax(0, ${paneWidth}fr) 20px minmax(0, ${100 - paneWidth}fr)` },
        gridTemplateRows: { md: "minmax(0, 1fr)" },
      }}>
        <Paper id="reading-passage-panel" ref={passageRef} component="article" variant="outlined" {...regionHandlers} onScroll={closeHighlightMenu} sx={{
          ...panel,
          "& ::highlight(reading-answer-location)": { backgroundColor: "#FFEB3B", color: "#0F172A" },
          "& [data-reading-located]": { backgroundColor: "#FFEB3B" },
        }} aria-label={`Passage ${part.section}`}>
          {mountedParts.map((item) => (
            <Box key={item.id} hidden={item.id !== part.id}>
              <Typography variant="subtitle2" color="primary.dark">Passage {item.section}</Typography>
              <Box sx={{
                "& > :is(h1, h2, h3, h4):first-child, & > div:first-child > :is(h1, h2, h3, h4):first-child": {
                  textAlign: "center",
                  fontSize: { xs: "1.25rem", md: "1.5rem" },
                  fontWeight: 750,
                  lineHeight: 1.3,
                  my: 1,
                },
              }}>
                <ListeningContent html={item.content} />
              </Box>
            </Box>
          ))}
        </Paper>
        <ReadingSplitHandle value={paneWidth} onChange={setPaneWidth} />
        <Box sx={{ minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column" }}>
          <Box ref={questionRef} {...regionHandlers} onScroll={closeHighlightMenu} sx={{ ...panel, flex: 1 }}>
            {locateMessage && <Alert severity="info" role="status">{locateMessage}</Alert>}
            {mountedParts.map((item) => (
              <Box key={item.id} hidden={item.id !== part.id}>
                <Stack spacing={1.25}>
                  {item.questionSets.map((set) => <ReadingQuestionSet key={set.id} set={set} answers={answers} review={review}
                    onInspectAnswer={inspectAnswer} locatedId={locatedId} explanation={explanation}
                    onAnswer={(id, value) => setAnswers((previous) => ({ ...previous, [id]: value }))} />)}
                </Stack>
              </Box>
            ))}
          </Box>
          {explanation && (
            <Paper component="section" square elevation={2} id="reading-explanation"
              aria-labelledby="reading-explanation-title"
              sx={{ flexShrink: 0, position: { xs: "sticky", md: "relative" }, bottom: 0, zIndex: 1,
                borderTop: "2px solid", borderColor: "primary.main", bgcolor: "background.paper", overflowWrap: "anywhere" }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{ px: 2, py: 0.5 }}>
                <Typography id="reading-explanation-title" component="h2" fontWeight={800} aria-live="polite">
                  Câu {explanation.label} · Giải thích đáp án
                </Typography>
                <Button size="small" onClick={() => setExplanation(null)}>Đóng</Button>
              </Stack>
              <Box key={explanation.id} tabIndex={0} role="group" aria-label="Nội dung giải thích"
                sx={{ maxHeight: "min(30dvh, 20rem)", overflow: "auto", px: 2, pb: 1.5,
                  "& img": { maxWidth: "100%", height: "auto" }, "& p": { my: 0.5 },
                  "& ul, & ol": { pl: 3 }, "& ul": { listStyle: "disc" }, "& ol": { listStyle: "decimal" } }}>
                <ListeningContent html={explanation.explanation} />
              </Box>
            </Paper>
          )}
        </Box>
      </Box>
      <Box
        component="nav"
        aria-label="Đi tới câu hỏi"
        sx={{ overflowX: "auto", flexShrink: 0, bgcolor: "white", borderTop: "1px solid #E2E8F0", px: 1.25, py: 1, scrollbarWidth: "thin" }}
      >
        <Stack direction="row" alignItems="center" useFlexGap spacing={isFull ? 1.25 : 0.75} sx={{ width: "max-content", mx: "auto" }}>
          {isFull || review ? groups.map(({ label, slots }) => (
            <Stack
              key={label ?? "passage"}
              role={label ? "group" : undefined}
              aria-label={label}
              direction="row"
              useFlexGap
              spacing={isFull ? { xs: 0.75, md: 0.4, lg: 0.5 } : 0.75}
              sx={isFull ? { flexShrink: 0, p: { xs: 0.75, md: 0.5 }, border: "1px solid", borderColor: "divider", borderRadius: 1.5 } : undefined}
            >
              {slots.map((slot) => {
                const status = slot.result === "correct" ? ", đúng" : slot.result === "incorrect" ? ", sai"
                  : !review && slot.answered ? ", đã trả lời" : "";
                return (
                  <Button
                    key={slot.number}
                    size="small"
                    color={slot.result === "correct" ? "success" : slot.result === "incorrect" ? "error" : "primary"}
                    variant={(review ? slot.result : slot.answered) ? "contained" : "outlined"}
                    aria-current={activeSlot === slot.number ? "step" : undefined}
                    aria-label={`Câu ${slot.number}${status}`}
                    onClick={() => jumpToSlot(slot)}
                    sx={{
                      minWidth: isFull ? { xs: 36, md: 25, lg: 26 } : 36, minHeight: { xs: 40, md: 34 },
                      px: 0.25, whiteSpace: "nowrap", fontWeight: activeSlot === slot.number ? 800 : 500,
                    }}
                  >
                    {slot.number}
                  </Button>
                );
              })}
            </Stack>
          )) : questions.map((question) => (
            <Button
              key={question.id}
              size="small"
              variant={answers[question.id]?.length ? "contained" : "outlined"}
              sx={{ minWidth: 36, minHeight: { xs: 40, md: 34 }, whiteSpace: "nowrap" }}
              onClick={() => focusQuestion(question.id)}
            >
              {question.label}
            </Button>
          ))}
        </Stack>
      </Box>
      {!review && (
        <>
          <Dialog open={!started} disableEscapeKeyDown aria-labelledby="reading-start-title">
            <DialogTitle id="reading-start-title">Bắt đầu bài Reading</DialogTitle>
            <DialogContent>
              Đồng hồ bắt đầu khi bấm Làm bài.
              <PracticeTimeField value={durationInput} onChange={setDurationDraft} />
            </DialogContent>
            <DialogActions>
              <Button component={Link} to={cataloguePath}>Quay lại</Button>
              <Button autoFocus variant="contained" disabled={!isValidPracticeMinutes(durationInput)}
                onClick={() => start(durationInput)}>Làm bài</Button>
            </DialogActions>
          </Dialog>
          {timerOpen && started && remaining > 0 && (
            <PracticeTimeDialog minutes={minutes} onExtend={extend} onClose={() => setTimerOpen(false)} />
          )}
          <Dialog open={confirm} onClose={() => setConfirm(false)}>
            <DialogTitle>Nộp bài Reading?</DialogTitle>
            <DialogActions>
              <Button onClick={() => setConfirm(false)}>Tiếp tục làm</Button>
              <Button variant="contained" onClick={submit}>Kiểm tra đáp án</Button>
            </DialogActions>
          </Dialog>
        </>
      )}
    </Box>
  );
}
