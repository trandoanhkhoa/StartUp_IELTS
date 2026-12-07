import { PracticeNotice, usePracticeAttempt } from "../shared/PracticeProgress.jsx";

import { useState, useEffect, useRef } from "react";
import { useParams } from "react-router-dom";
import userApi from "@/api/user_api/userApi.jsx";

import {
  Box,
  Container,
  Typography,
  Stack,
  Button,
  IconButton,
  TextField,
  Tabs,
  Tab,
  Paper,
  Chip,
  Divider,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControlLabel,
  Checkbox,
  LinearProgress,
  Tooltip,
  CircularProgress,
  Alert,
  Slider,
  FormControl,
  Select,
  MenuItem,
} from "@mui/material";

import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import HeadphonesOutlinedIcon from "@mui/icons-material/HeadphonesOutlined";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import CancelRoundedIcon from "@mui/icons-material/CancelRounded";
import SkipNextRoundedIcon from "@mui/icons-material/SkipNextRounded";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";
import PauseRoundedIcon from "@mui/icons-material/PauseRounded";
import VolumeUpRoundedIcon from "@mui/icons-material/VolumeUpRounded";
import VolumeOffRoundedIcon from "@mui/icons-material/VolumeOffRounded";
import ReplayRoundedIcon from "@mui/icons-material/ReplayRounded";
import SkipPreviousRoundedIcon from "@mui/icons-material/SkipPreviousRounded";


// =====================================
// ANSWER HELPERS
// =====================================
// Không phân biệt chữ hoa/thường, bỏ dấu câu và chuẩn hóa khoảng trắng.
const normalizeAnswer = (value) =>
  String(value ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/'/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

// Chuyển solution thành mảng các nhóm đáp án.
// Ví dụ: [["These"], ["two-day", "two day", "2 day"]]
const parseSolution = (solution) => {
  if (solution == null || solution === "") return [];

  let parsed = solution;

  if (typeof solution === "string") {
    try {
      parsed = JSON.parse(solution);
    } catch {
      // Tương thích dữ liệu cũ: solution là một câu string bình thường.
      return [[solution]];
    }
  }

  if (Array.isArray(parsed)) {
    return parsed.map((item) =>
      Array.isArray(item)
        ? item.map((answer) => String(answer ?? ""))
        : [String(item ?? "")]
    );
  }

  return [[String(parsed)]];
};

// Lấy đáp án đầu tiên ở mỗi nhóm để hiển thị trên giao diện.
const getCorrectAnswerText = (solution) =>
  parseSolution(solution)
    .map((answers) => answers[0] || "")
    .join(" ");

// So sánh câu trả lời, hỗ trợ nhiều đáp án thay thế trong từng nhóm.
// Dùng memoization để tránh tạo toàn bộ tổ hợp đáp án (Cartesian product).
const checkAnswer = (userAnswer, solution) => {
  const answerGroups = parseSolution(solution);
  const userWords = normalizeAnswer(userAnswer).split(" ").filter(Boolean);

  if (!answerGroups.length || !userWords.length) return false;

  const normalizedGroups = answerGroups.map((group) =>
    group
      .map((answer) => normalizeAnswer(answer).split(" ").filter(Boolean))
      .filter((words) => words.length > 0)
  );

  const memo = new Map();

  const match = (groupIndex, wordIndex) => {
    if (groupIndex === normalizedGroups.length) {
      return wordIndex === userWords.length;
    }

    const key = `${groupIndex}:${wordIndex}`;
    if (memo.has(key)) return memo.get(key);

    const isMatched = normalizedGroups[groupIndex].some((alternative) => {
      const endIndex = wordIndex + alternative.length;
      if (endIndex > userWords.length) return false;

      const sameWords = alternative.every(
        (word, index) => userWords[wordIndex + index] === word
      );

      return sameWords && match(groupIndex + 1, endIndex);
    });

    memo.set(key, isMatched);
    return isMatched;
  };

  return match(0, 0);
};

// So sánh theo từng từ để nhận diện từ thiếu, sai chính tả và từ thừa.
// Giữ lại vị trí ký tự trong câu người dùng để focus chính xác vào lỗi.
const getAnswerDiff = (userAnswer, expectedAnswer) => {
  const tokenize = (value) => {
    const tokens = [];
    const regex = /\S+/g;
    let match;
    while ((match = regex.exec(String(value ?? "")))) {
      tokens.push({
        text: match[0],
        start: match.index,
        end: match.index + match[0].length,
        normalized: normalizeAnswer(match[0]),
      });
    }
    return tokens;
  };

  const user = tokenize(userAnswer);
  const expected = tokenize(expectedAnswer);
  const rows = expected.length + 1;
  const cols = user.length + 1;
  const dp = Array.from({ length: rows }, () => Array(cols).fill(0));

  for (let i = 0; i < rows; i++) dp[i][0] = i;
  for (let j = 0; j < cols; j++) dp[0][j] = j;

  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const cost = expected[i - 1].normalized === user[j - 1].normalized ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,      // thiếu từ trong câu người dùng
        dp[i][j - 1] + 1,      // thừa từ trong câu người dùng
        dp[i - 1][j - 1] + cost // từ sai / đúng
      );
    }
  }

  const expectedFeedback = Array(expected.length).fill(null).map((_, i) => ({
    text: expected[i].text,
    status: "correct",
  }));
  const errors = [];
  let i = expected.length;
  let j = user.length;

  while (i > 0 || j > 0) {
    if (
      i > 0 && j > 0 &&
      expected[i - 1].normalized === user[j - 1].normalized &&
      dp[i][j] === dp[i - 1][j - 1]
    ) {
      i--; j--;
      continue;
    }

    // Ưu tiên thay thế khi chi phí bằng nhau để bắt lỗi chính tả.
    if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + 1) {
      expectedFeedback[i - 1].status = "wrong";
      expectedFeedback[i - 1].typedText = user[j - 1].text;
      errors.push({
        type: "wrong",
        expected: expected[i - 1].text,
        actual: user[j - 1].text,
        start: user[j - 1].start,
        end: user[j - 1].end,
      });
      i--; j--;
      continue;
    }

    if (i > 0 && dp[i][j] === dp[i - 1][j] + 1) {
      expectedFeedback[i - 1].status = "missing";
      const caret = j < user.length ? user[j].start : (j > 0 ? user[j - 1].end : 0);
      errors.push({
        type: "missing",
        expected: expected[i - 1].text,
        actual: "",
        start: caret,
        end: caret,
      });
      i--;
      continue;
    }

    if (j > 0) {
      errors.push({
        type: "extra",
        expected: "",
        actual: user[j - 1].text,
        start: user[j - 1].start,
        end: user[j - 1].end,
      });
      j--;
      continue;
    }
  }

  const orderedErrors = errors.reverse();
  return {
    expectedFeedback,
    errors: orderedErrors,
    firstError: orderedErrors[0] || null,
  };
};

export default function ListeningDictation({ lesson }) {
  const { listeningId } = useParams();
  const checkedQuestions = useRef({ lesson: listeningId, answers: new Map() });

  // =====================================
  // STATE
  // =====================================
  const [audioSrc, setAudioSrc] = useState("");
  const [questions, setQuestions] = useState([]);

  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState("");

  const [tab, setTab] = useState(0);
  const [questionIndex, setQuestionIndex] = useState(0);

  const [userAnswer, setUserAnswer] = useState("");
  const [isChecked, setIsChecked] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [answerDiff, setAnswerDiff] = useState(null);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showAnswerImmediately, setShowAnswerImmediately] =
    useState(true);
  const [showFullAnswer, setShowFullAnswer] = useState(false);

  // Audio
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioReady, setAudioReady] = useState(false);
  const [audioError, setAudioError] = useState("");
  const [dictationRate, setDictationRate] = useState(1);

  const audioRef = useRef(null);
  // Ref để tự động focus ô nhập câu trả lời sau khi chuyển câu.
  const answerInputRef = useRef(null);
  const ctrlPressedRef = useRef(false);
  const ctrlUsedWithOtherKeyRef = useRef(false);
  const autoPlayNextRef = useRef(false);

  // Full transcript player state
  const fullTranscriptAudioRef = useRef(null);
  const transcriptListRefs = useRef([]);
  const [transcriptIndex, setTranscriptIndex] = useState(0);
  const [transcriptPlaying, setTranscriptPlaying] = useState(false);
  const [transcriptCurrentTime, setTranscriptCurrentTime] = useState(0);
  const [transcriptDuration, setTranscriptDuration] = useState(0);
  const [transcriptVolume, setTranscriptVolume] = useState(1);
  const [transcriptMuted, setTranscriptMuted] = useState(false);
  const [transcriptRate, setTranscriptRate] = useState(1);
  const [transcriptRepeat, setTranscriptRepeat] = useState(false);

  

  // =====================================
  // FETCH LISTENING DETAILS
  // =====================================
  useEffect(() => {
    let isMounted = true;

    const fetchListeningDetails = async () => {
      if (!listeningId) {
        setFetchError("Không tìm thấy Listening ID.");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setFetchError("");

        setAudioSrc("");
        setQuestions([]);
        setQuestionIndex(0);

        const res = await userApi.getListeningDetailById(listeningId);

        const audio = res.data?.audioSrc || "";

        const result = Array.isArray(res.data?.detailLessons)
          ? res.data.detailLessons
          : [];

        const sortedQuestions = [...result].sort(
          (a, b) => Number(a.position) - Number(b.position)
        );

        if (!isMounted) return;

        setAudioSrc(audio);
        setQuestions(sortedQuestions);
        setQuestionIndex(0);

        if (!audio) {
          setAudioError("Bài Listening chưa có đường dẫn audio.");
        } else {
          setAudioError("");
        }
      } catch (err) {
        console.error("Lỗi lấy Listening Detail:", err);

        if (isMounted) {
          setFetchError(
            typeof err.response?.data === "string"
              ? err.response.data
              : "Không thể tải dữ liệu bài Dictation. Vui lòng thử lại."
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchListeningDetails();

    return () => {
      isMounted = false;
    };
  }, [listeningId]);

  // =====================================
  // CURRENT QUESTION
  // =====================================
  const totalQuestions = questions.length;
  const practice = usePracticeAttempt("dictation", Number(listeningId), 0, !loading && !fetchError && totalQuestions > 0);
  const currentQuestion = questions[questionIndex] || {};

  const correctAnswer = getCorrectAnswerText(currentQuestion.solution);
  const currentAudio = audioSrc || "";

  // Áp dụng tốc độ phát cho audio Dictation, kể cả khi đổi câu hoặc đổi tốc độ.
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = dictationRate;
    }
  }, [dictationRate, currentAudio]);

  const progress =
    totalQuestions > 0
      ? ((questionIndex + 1) / totalQuestions) * 100
      : 0;

  // =====================================
  // CURRENT AUDIO TIME RANGE
  // =====================================
  const getCurrentTimeRange = () => {
    const start = Number(currentQuestion.timeStart);
    const end = Number(currentQuestion.timeEnd);

    if (
      currentQuestion.timeStart == null ||
      currentQuestion.timeEnd == null ||
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      start < 0 ||
      end <= start
    ) {
      return null;
    }

    return { start, end };
  };

  const timeRange = getCurrentTimeRange();

  const segmentStart = timeRange?.start ?? 0;
  const segmentEnd = timeRange?.end ?? 0;

  const segmentDuration = timeRange
    ? segmentEnd - segmentStart
    : 0;

  // Các đoạn transcript được lấy từ detailLessons để giữ đúng timeStart/timeEnd.
  // Nếu backend chỉ có transcript tổng, tách theo từng đoạn văn để vẫn hiển thị nội dung.
  const transcriptSegments = questions
    .map((item, originalIndex) => ({
      id: item.id ?? item._id ?? `segment-${originalIndex}`,
      title: item.title || item.partName || `Đoạn ${originalIndex + 1}`,
      text: String(item.content || item.transcript || "").trim(),
      start: Number(item.timeStart),
      end: Number(item.timeEnd),
      originalIndex,
    }))
    .filter((item) => item.text);

  const fallbackTranscript = String(lesson?.transcript || "").trim();
  const fullTranscriptSegments = transcriptSegments.length
    ? transcriptSegments
    : fallbackTranscript
        .split(/\n\s*\n/)
        .map((text, index) => ({
          id: `transcript-${index}`,
          title: `Đoạn ${index + 1}`,
          text: text.trim(),
          start: NaN,
          end: NaN,
          originalIndex: index,
        }))
        .filter((item) => item.text);

  const activeTranscriptSegment = fullTranscriptSegments[transcriptIndex] || null;
  const hasTranscriptTimeRange = Boolean(
    activeTranscriptSegment &&
    Number.isFinite(activeTranscriptSegment.start) &&
    Number.isFinite(activeTranscriptSegment.end) &&
    activeTranscriptSegment.start >= 0 &&
    activeTranscriptSegment.end > activeTranscriptSegment.start
  );

  const formatAudioTime = (seconds) => {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${String(secs).padStart(2, "0")}`;
  };

  const playTranscriptSegment = async (index, restart = true) => {
    const audio = fullTranscriptAudioRef.current;
    const segment = fullTranscriptSegments[index];
    if (!audio || !segment) return;

    setTranscriptIndex(index);
    audio.playbackRate = transcriptRate;
    audio.volume = transcriptVolume;
    audio.muted = transcriptMuted;

    const hasValidRange =
      Number.isFinite(segment.start) &&
      Number.isFinite(segment.end) &&
      segment.start >= 0 &&
      segment.end > segment.start;

    // Chọn câu sẽ tua đến đầu câu, sau đó audio tiếp tục chạy xuyên suốt
    // các câu tiếp theo; không pause ở cuối segment.
    if (hasValidRange && (restart || audio.currentTime < segment.start || audio.currentTime >= segment.end)) {
      audio.currentTime = segment.start;
      setTranscriptCurrentTime(segment.start);
    } else if (restart && !hasValidRange) {
      audio.currentTime = 0;
      setTranscriptCurrentTime(0);
    }

    try {
      await audio.play();
    } catch (error) {
      console.error("Không thể phát transcript audio:", error);
      setAudioError("Không thể phát audio transcript. Vui lòng kiểm tra đường dẫn.");
    }
  };

  const toggleTranscriptPlayback = async () => {
    const audio = fullTranscriptAudioRef.current;
    if (!audio) return;
    if (audio.paused) {
      await playTranscriptSegment(transcriptIndex, false);
    } else {
      audio.pause();
    }
  };

  const handleTranscriptTimeUpdate = (event) => {
    const audio = event.currentTarget;
    const currentTime = audio.currentTime;
    setTranscriptCurrentTime(currentTime);

    // Tự động đồng bộ highlight với câu đang được phát theo timeStart/timeEnd.
    // Nếu đang ở khoảng nghỉ giữa hai câu, giữ câu gần nhất đã bắt đầu.
    let matchedIndex = -1;
    let latestStartedIndex = -1;

    fullTranscriptSegments.forEach((segment, index) => {
      const hasValidRange =
        Number.isFinite(segment.start) &&
        Number.isFinite(segment.end) &&
        segment.start >= 0 &&
        segment.end > segment.start;

      if (!hasValidRange) return;
      if (currentTime >= segment.start) latestStartedIndex = index;
      if (currentTime >= segment.start && currentTime < segment.end) {
        matchedIndex = index;
      }
    });

    const nextIndex = matchedIndex >= 0 ? matchedIndex : latestStartedIndex;
    if (nextIndex >= 0 && nextIndex !== transcriptIndex) {
      setTranscriptIndex(nextIndex);
    }

    // Không dừng audio ở cuối câu. Chỉ lặp đoạn khi người dùng bật Repeat.
    const segment = fullTranscriptSegments[transcriptIndex];
    if (
      transcriptRepeat &&
      segment &&
      Number.isFinite(segment.start) &&
      Number.isFinite(segment.end) &&
      segment.end > segment.start &&
      currentTime >= segment.end
    ) {
      audio.currentTime = segment.start;
      setTranscriptCurrentTime(segment.start);
    }
  };

  const goToTranscriptSegment = (direction) => {
    const nextIndex = Math.min(
      Math.max(transcriptIndex + direction, 0),
      fullTranscriptSegments.length - 1
    );
    if (nextIndex !== transcriptIndex) playTranscriptSegment(nextIndex);
  };

  useEffect(() => {
    setTranscriptIndex(0);
    setTranscriptCurrentTime(0);
    setTranscriptPlaying(false);
    fullTranscriptAudioRef.current?.pause();
  }, [listeningId]);

  useEffect(() => {
    transcriptListRefs.current[transcriptIndex]?.scrollIntoView?.({
      behavior: "smooth",
      block: "nearest",
    });
  }, [transcriptIndex, tab]);

  useEffect(() => {
    const audio = fullTranscriptAudioRef.current;
    if (!audio) return;
    audio.volume = transcriptVolume;
    audio.muted = transcriptMuted;
    audio.playbackRate = transcriptRate;
  }, [transcriptVolume, transcriptMuted, transcriptRate, tab]);

  // Thời gian hiện tại tính từ đầu đoạn audio của câu hỏi
  const segmentCurrentTime = Math.min(
    segmentDuration,
    Math.max(0, audioCurrentTime - segmentStart)
  );

  // =====================================
  // RESET WHEN CHANGE QUESTION
  // =====================================
  useEffect(() => {
    setUserAnswer(currentQuestion.defaultInput || "");
    setIsChecked(false);
    setIsCorrect(false);
    setAnswerDiff(null);

    setIsPlaying(false);
    setAudioCurrentTime(Number(currentQuestion.timeStart ?? 0));

    const audio = audioRef.current;

    if (audio) {
      audio.pause();

      if (
        audio.readyState >= 1 &&
        currentQuestion.timeStart != null
      ) {
        const start = Number(currentQuestion.timeStart);

        if (Number.isFinite(start) && start >= 0) {
          audio.currentTime = start;
        }
      }
    }
  }, [
    questionIndex,
    currentQuestion.defaultInput,
    currentQuestion.timeStart,
  ]);

  // =====================================
  // AUDIO: LOADED METADATA
  // =====================================
  const handleAudioLoaded = (e) => {
    const audio = e.currentTarget;

    setAudioReady(true);
    setAudioError("");
    audio.playbackRate = dictationRate;

    const range = getCurrentTimeRange();

    if (range) {
      audio.currentTime = range.start;
      setAudioCurrentTime(range.start);
    }
  };

  // =====================================
  // AUDIO: PLAY CURRENT QUESTION
  // =====================================
  const playCurrentQuestion = async () => {
    const audio = audioRef.current;
    const range = getCurrentTimeRange();

    if (!audio || !range) return;

    try {
      // Đợi audio tải metadata
      if (audio.readyState < 1) {
        await new Promise((resolve, reject) => {
          const handleLoaded = () => {
            cleanup();
            resolve();
          };

          const handleError = () => {
            cleanup();
            reject(new Error("Không thể tải audio."));
          };

          const cleanup = () => {
            audio.removeEventListener(
              "loadedmetadata",
              handleLoaded
            );
            audio.removeEventListener("error", handleError);
          };

          audio.addEventListener("loadedmetadata", handleLoaded);
          audio.addEventListener("error", handleError);
        });
      }

      // Luôn áp dụng tốc độ Dictation đã chọn trước khi phát.
      audio.playbackRate = dictationRate;

      // Kiểm tra lại khoảng thời gian sau khi tải audio
      const latestRange = getCurrentTimeRange();

      if (!latestRange) return;

      // Nếu đang ở ngoài đoạn hiện tại hoặc đã phát hết
      // thì đưa về đầu đoạn.
      if (
        audio.currentTime < latestRange.start ||
        audio.currentTime >= latestRange.end
      ) {
        audio.currentTime = latestRange.start;
        setAudioCurrentTime(latestRange.start);
      }

      await audio.play();
    } catch (error) {
      console.error("Không thể phát audio:", error);
      setAudioError("Không thể phát audio. Vui lòng kiểm tra đường dẫn.");
    }
  };

  // Tự động phát đoạn audio tương ứng sau khi chuyển sang câu mới.
  // Đặt effect sau effect reset câu hỏi để currentTime đã được cập nhật.
  useEffect(() => {
    if (!autoPlayNextRef.current) return;

    autoPlayNextRef.current = false;
    playCurrentQuestion();
  }, [questionIndex, audioReady]);

  // Tự động đưa con trỏ về ô nhập khi sang câu mới.
  // Chờ trạng thái isChecked/isCorrect của câu mới được reset xong.
  useEffect(() => {
    if (
      tab !== 0 ||
      loading ||
      settingsOpen ||
      isChecked ||
      isCorrect
    ) {
      return;
    }

    answerInputRef.current?.focus();
  }, [
    questionIndex,
    tab,
    loading,
    settingsOpen,
    isChecked,
    isCorrect,
  ]);

  // Khi đáp án sai, focus và chọn đúng từ sai; nếu thiếu từ thì đặt caret
  // tại vị trí cần chèn từ để người học có thể gõ bổ sung ngay.
  useEffect(() => {
    if (!answerDiff?.firstError || isCorrect || tab !== 0) return;

    const input = answerInputRef.current;
    if (!input) return;

    input.focus();
    input.setSelectionRange(
      answerDiff.firstError.start,
      answerDiff.firstError.end
    );
  }, [answerDiff, isCorrect, tab]);

  // =====================================
  // AUDIO: TIME UPDATE
  // =====================================
  const handleAudioTimeUpdate = (e) => {
    const audio = e.currentTarget;
    const range = getCurrentTimeRange();

    if (!range) return;

    // Nếu audio đã chạy đến cuối câu
    if (audio.currentTime >= range.end) {
      audio.pause();
      audio.currentTime = range.start;

      setAudioCurrentTime(range.start);
      setIsPlaying(false);
      return;
    }

    setAudioCurrentTime(audio.currentTime);
  };

  // =====================================
  // AUDIO: SEEK
  // =====================================
  const handleSeek = (e) => {
    const audio = audioRef.current;
    const range = getCurrentTimeRange();

    if (!audio || !range || !audioReady) return;

    const value = Number(e.target.value);

    // Giá trị trên thanh tua là thời gian tương đối
    // của câu hỏi, cần cộng với timeStart.
    const targetTime = range.start + value;

    // Không cho tua vượt ra ngoài đoạn câu hỏi
    const safeEnd = Math.max(range.start, range.end - 0.05);

    const finalTime = Math.min(
      Math.max(targetTime, range.start),
      safeEnd
    );

    audio.currentTime = finalTime;
    setAudioCurrentTime(finalTime);
  };

  // =====================================
  // AUDIO: PLAY / PAUSE
  // =====================================
  const toggleAudio = async () => {
    const audio = audioRef.current;

    if (!audio) return;

    if (audio.paused) {
      await playCurrentQuestion();
    } else {
      audio.pause();
    }
  };

  // =====================================
  // CHECK ANSWER
  // =====================================
  const handleCheck = () => {
    if (!userAnswer.trim() || !correctAnswer.trim()) return;

    const correct = checkAnswer(
      userAnswer,
      currentQuestion.solution
    );

    recordAnswer({ answer: userAnswer, correct });
    setIsCorrect(correct);
    setIsChecked(true);
    setAnswerDiff(correct ? null : getAnswerDiff(userAnswer, correctAnswer));
  };


  // =====================================
  // NAVIGATION
  // =====================================
  const handleNext = () => {
    if (questionIndex >= totalQuestions - 1) return;
    if (checkedQuestions.current.lesson !== listeningId || !checkedQuestions.current.answers.has(questionIndex)) {
      recordAnswer({ answer: "", correct: false, skipped: true });
    }

    // Đánh dấu để effect phát audio của câu mới sau khi questionIndex cập nhật.
    autoPlayNextRef.current = true;
    audioRef.current?.pause();
    setAnswerDiff(null);
    setQuestionIndex((prev) => prev + 1);
  };

  const handlePrevious = () => {
    if (questionIndex <= 0) return;

    audioRef.current?.pause();
    setAnswerDiff(null);
    setQuestionIndex((prev) => prev - 1);
  };

  function recordAnswer(answer) {
    if (checkedQuestions.current.lesson !== listeningId) {
      checkedQuestions.current = { lesson: listeningId, answers: new Map() };
    }
    const recorded = checkedQuestions.current.answers;
    recorded.set(questionIndex, answer);
    if (recorded.size === totalQuestions) {
      const results = Array.from({ length: totalQuestions }, (_, index) => recorded.get(index));
      practice.complete({ correct: results.filter((item) => item.correct).length, total: totalQuestions, answers: results });
    }
  }



  // =====================================
  // KEYBOARD SHORTCUTS
  // Ctrl (nhấn và thả riêng) = Play/Pause audio
  // Enter = Check answer; nếu đã đúng thì sang câu kế tiếp
  // Shift + Enter = xuống dòng
  // =====================================
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Control") {
        if (!ctrlPressedRef.current) {
          ctrlPressedRef.current = true;
          ctrlUsedWithOtherKeyRef.current = false;
        }
        return;
      }

      // Không coi Ctrl + phím khác là thao tác phát audio.
      if (ctrlPressedRef.current) {
        ctrlUsedWithOtherKeyRef.current = true;
      }

      const isPlainEnter =
        event.key === "Enter" &&
        !event.shiftKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.metaKey;

      if (
        isPlainEnter &&
        tab === 0 &&
        !loading &&
        !settingsOpen
      ) {
        const isAnswerField =
          event.target instanceof HTMLElement &&
          event.target.tagName === "TEXTAREA";

        // Khi đáp án đã đúng, Enter sẽ chuyển câu dù textarea đã bị khóa.
        if (isChecked && isCorrect) {
          event.preventDefault();
          handleNext();
        } else if (isAnswerField) {
          event.preventDefault();
          handleCheck();
        }
      }
    };

    const handleKeyUp = (event) => {
      if (event.key !== "Control") return;

      const shouldPlay = !ctrlUsedWithOtherKeyRef.current;
      ctrlPressedRef.current = false;
      ctrlUsedWithOtherKeyRef.current = false;

      if (shouldPlay && tab === 0 && !loading && !settingsOpen) {
        event.preventDefault();
        toggleAudio();
      }
    };

    const handleWindowBlur = () => {
      ctrlPressedRef.current = false;
      ctrlUsedWithOtherKeyRef.current = false;
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleWindowBlur);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleWindowBlur);
    };
  }, [
    tab,
    loading,
    settingsOpen,
    isChecked,
    isCorrect,
    handleCheck,
    handleNext,
    toggleAudio,
  ]);

  // =====================================
  // SHOW ANSWER
  // =====================================
  const shouldShowAnswer =
    isChecked && (!isCorrect || showAnswerImmediately || showFullAnswer);

  // Chỉ hiển thị phần đáp án tương ứng với phần người dùng đã nhập.
  // Từ bị thiếu vẫn được tính vào phần hiển thị; từ thừa thì không làm lộ
  // thêm đáp án ở phía sau.
  const trimmedAnswerEnd = userAnswer.trimEnd().length;
  const typedWordCount = userAnswer.trim()
    ? userAnswer.trim().split(/\s+/).filter(Boolean).length
    : 0;
  // Chỉ tính từ thiếu nằm TRƯỚC từ cuối cùng người dùng đã nhập.
  // Các từ thiếu ở cuối câu luôn phải tiếp tục được che bằng ***,
  // kể cả khi TextField có dấu cách/newline ở cuối.
  const missingWordCount = answerDiff?.errors?.filter(
    (error) => error.type === "missing" && error.start < trimmedAnswerEnd
  ).length || 0;
  const extraWordCount = answerDiff?.errors?.filter(
    (error) => error.type === "extra"
  ).length || 0;
  const visibleAnswerWordCount = Math.max(
    0,
    Math.min(
      correctAnswer.trim().split(/\s+/).filter(Boolean).length,
      typedWordCount + missingWordCount - extraWordCount
    )
  );
  // Luôn giữ đủ số vị trí từ của đáp án: phần người dùng chưa làm tới
  // được che bằng *** thay vì ẩn hoàn toàn.
  const displayedAnswerWords = correctAnswer.trim()
    ? correctAnswer.trim().split(/\s+/)
    : [];

  // =====================================
  // LOADING
  // =====================================
  if (loading) {
    return (
      <Box
        sx={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "center",
          bgcolor: "#F8FAFC",
          gap: 1.5,
        }}
      >
        <CircularProgress sx={{ color: "#0284C7" }} />

        <Typography fontSize={13} color="#64748B">
          Đang tải bài Dictation...
        </Typography>
      </Box>
    );
  }

  // =====================================
  // FETCH ERROR
  // =====================================
  if (fetchError) {
    return (
      <Container sx={{ py: 5 }}>
        <Alert severity="error">{fetchError}</Alert>

        <Button
          sx={{ mt: 2, textTransform: "none" }}
          onClick={() => window.location.reload()}
        >
          Thử lại
        </Button>
      </Container>
    );
  }

  // =====================================
  // EMPTY DATA
  // =====================================
  if (questions.length === 0) {
    return (
      <Container sx={{ py: 5 }}>
        <Alert severity="info">
          Bài Listening này chưa có câu hỏi Dictation.
        </Alert>
      </Container>
    );
  }

  // =====================================
  // MAIN UI
  // =====================================
  return (
    <Box
      sx={{
        minHeight: "100vh",
        bgcolor: "#F8FAFC",
        py: { xs: 2, sm: 3 },
      }}
    >
      <PracticeNotice notice={practice.notice} closeNotice={practice.closeNotice} />
      <Container maxWidth="xl" disableGutters>
        {/* HEADER */}
        <Box sx={{ px: { xs: 1.5, sm: 2 }, mb: 2 }}>
          <Stack
            direction="row"
            alignItems="center"
            flexWrap="wrap"
            gap={1}
          >
            <Typography
              sx={{
                fontSize: { xs: 17, sm: 21 },
                fontWeight: 800,
                color: "#0F172A",
              }}
            >
              {lesson?.bookName || "Cambridge Listening"}
            </Typography>

            <Chip
              label={`Vocab level: ${lesson?.vocabLevel || "B1"}`}
              size="small"
              sx={{
                bgcolor: "#E0F2FE",
                color: "#0284C7",
                fontWeight: 600,
                fontSize: 11,
                height: 24,
              }}
            />
          </Stack>

          <Typography
            sx={{
              mt: 0.3,
              fontSize: { xs: 13, sm: 15 },
              color: "#64748B",
            }}
          >
            {lesson?.lessonName || ""}
          </Typography>
        </Box>

        {/* MAIN PANEL */}
        <Paper
          elevation={0}
          sx={{
            mx: { xs: 1, sm: 2 },
            border: "1px solid #E2E8F0",
            borderRadius: 2,
            overflow: "hidden",
            bgcolor: "#FFFFFF",
            boxShadow: "0 4px 14px rgba(15,23,42,0.05)",
          }}
        >
          {/* TABS */}
          <Box
            sx={{
              px: { xs: 1, sm: 2 },
              borderBottom: "1px solid #E2E8F0",
              bgcolor: "#FFFFFF",
            }}
          >
            <Tabs
              value={tab}
              onChange={(_, value) => {
                if (value !== 1) fullTranscriptAudioRef.current?.pause();
                if (value !== 0) audioRef.current?.pause();
                setTab(value);
              }}
              variant="scrollable"
              scrollButtons={false}
              sx={{
                minHeight: 48,
                "& .MuiTab-root": {
                  minHeight: 48,
                  minWidth: 100,
                  px: 2,
                  textTransform: "none",
                  fontSize: 13,
                  fontWeight: 600,
                  color: "#64748B",
                },
                "& .Mui-selected": {
                  color: "#0284C7 !important",
                },
                "& .MuiTabs-indicator": {
                  height: 2,
                  bgcolor: "#0284C7",
                  borderRadius: 2,
                },
              }}
            >
              <Tab label="Dictation" />
              <Tab label="Full transcript" />
            </Tabs>
          </Box>

          {/* ================================= */}
          {/* DICTATION */}
          {/* ================================= */}
          {tab === 0 && (
            <Box sx={{ p: { xs: 1.5, sm: 2.5 } }}>
              {/* QUESTION NAVIGATION */}
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
                mb={2}
              >
                <Stack direction="row" alignItems="center" spacing={1}>
                  <Tooltip title="Câu trước">
                    <span>
                      <IconButton
                        size="small"
                        onClick={handlePrevious}
                        disabled={questionIndex === 0}
                        sx={{ color: "#0284C7" }}
                      >
                        <ArrowBackRoundedIcon />
                      </IconButton>
                    </span>
                  </Tooltip>

                  <Typography
                    sx={{
                      fontSize: 14,
                      fontWeight: 700,
                      color: "#0F172A",
                      minWidth: 65,
                      textAlign: "center",
                    }}
                  >
                    {questionIndex + 1} / {totalQuestions}
                  </Typography>

                  <Tooltip title="Câu tiếp theo">
                    <span>
                      <IconButton
                        size="small"
                        onClick={handleNext}
                        disabled={questionIndex >= totalQuestions - 1}
                        sx={{ color: "#0284C7" }}
                      >
                        <ArrowForwardRoundedIcon />
                      </IconButton>
                    </span>
                  </Tooltip>
                </Stack>

                <Button
                  size="small"
                  startIcon={<SettingsOutlinedIcon />}
                  onClick={() => setSettingsOpen(true)}
                  sx={{
                    color: "#64748B",
                    textTransform: "none",
                    fontWeight: 600,
                    minWidth: 0,
                  }}
                >
                  Settings
                </Button>
              </Stack>

              {/* PROGRESS */}
              <LinearProgress
                variant="determinate"
                value={progress}
                sx={{
                  height: 3,
                  mb: 2,
                  borderRadius: 5,
                  bgcolor: "#E2E8F0",
                  "& .MuiLinearProgress-bar": {
                    bgcolor: "#0284C7",
                    borderRadius: 5,
                  },
                }}
              />

              {/* ================================= */}
              {/* AUDIO PLAYER */}
              {/* ================================= */}
              <Box
                sx={{
                  mb: 2,
                  p: 1.5,
                  borderRadius: 2,
                  bgcolor: "#F1F5F9",
                  maxWidth: 650,
                }}
              >
                {currentAudio && (
                  <>
                    <audio
                      ref={audioRef}
                      key={currentAudio}
                      src={currentAudio}
                      preload="auto"
                      onLoadedMetadata={handleAudioLoaded}
                      onCanPlay={() => setAudioReady(true)}
                      onTimeUpdate={handleAudioTimeUpdate}
                      onPlay={() => setIsPlaying(true)}
                      onPause={() => setIsPlaying(false)}
                      onEnded={() => setIsPlaying(false)}
                      onError={() => {
                        setAudioReady(false);
                        setAudioError(
                          "Không thể tải file audio. Vui lòng kiểm tra đường dẫn."
                        );
                      }}
                    />

                    <Stack spacing={1}>
                      {/* AUDIO TITLE */}
                      <Stack
                        direction="row"
                        alignItems="center"
                        spacing={1}
                      >
                        <HeadphonesOutlinedIcon
                          sx={{ color: "#0284C7", fontSize: 22 }}
                        />

                        <Box sx={{ flex: 1 }}>
                          <Typography
                            sx={{
                              fontSize: 13,
                              fontWeight: 700,
                              color: "#0F172A",
                            }}
                          >
                            Listening - Question {questionIndex + 1}
                          </Typography>

                          <Typography
                            sx={{
                              fontSize: 11,
                              color: "#64748B",
                            }}
                          >
                            {timeRange
                              ? `${segmentStart.toFixed(1)}s - ${segmentEnd.toFixed(1)}s`
                              : "Chưa có thời gian bắt đầu/kết thúc cho câu này"}
                          </Typography>
                        </Box>
                      </Stack>

                      {/* AUDIO ERROR */}
                      {audioError && (
                        <Alert severity="error" sx={{ py: 0 }}>
                          {audioError}
                        </Alert>
                      )}

                      {/* AUDIO CONTROLS */}
                      <Stack
                        direction="row"
                        alignItems="center"
                        spacing={1}
                      >
                        <IconButton
                          onClick={toggleAudio}
                          disabled={!timeRange || !audioReady}
                          sx={{
                            bgcolor: "#0284C7",
                            color: "#FFFFFF",
                            width: 38,
                            height: 38,
                            flexShrink: 0,
                            "&:hover": {
                              bgcolor: "#0369A1",
                            },
                            "&.Mui-disabled": {
                              bgcolor: "#CBD5E1",
                              color: "#FFFFFF",
                            },
                          }}
                        >
                          {isPlaying ? (
                            <PauseRoundedIcon />
                          ) : (
                            <PlayArrowRoundedIcon />
                          )}
                        </IconButton>

                        {/* CURRENT TIME */}
                        <Typography
                          sx={{
                            fontSize: 11,
                            color: "#475569",
                            minWidth: 40,
                            textAlign: "center",
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {segmentCurrentTime.toFixed(1)}s
                        </Typography>

                        {/* SEEK BAR */}
                        <Box sx={{ flex: 1, display: "flex" }}>
                          <input
                            type="range"
                            min={0}
                            max={segmentDuration || 1}
                            step={0.1}
                            value={segmentCurrentTime}
                            disabled={!timeRange || !audioReady}
                            onChange={handleSeek}
                            style={{
                              width: "100%",
                              accentColor: "#0284C7",
                              cursor:
                                timeRange && audioReady
                                  ? "pointer"
                                  : "not-allowed",
                            }}
                          />
                        </Box>

                        {/* TOTAL TIME */}
                        <Typography
                          sx={{
                            fontSize: 11,
                            color: "#475569",
                            minWidth: 40,
                            textAlign: "center",
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {segmentDuration.toFixed(1)}s
                        </Typography>

                        {/* DICTATION PLAYBACK SPEED */}
                        <FormControl size="small" sx={{ minWidth: 76, flexShrink: 0 }}>
                          <Select
                            value={dictationRate}
                            onChange={(event) => {
                              const rate = Number(event.target.value);
                              setDictationRate(rate);
                              if (audioRef.current) {
                                audioRef.current.playbackRate = rate;
                              }
                            }}
                            displayEmpty
                            inputProps={{ "aria-label": "Dictation audio speed" }}
                            sx={{
                              height: 32,
                              fontSize: 12,
                              bgcolor: "#FFFFFF",
                              borderRadius: 1.5,
                              "& .MuiSelect-select": { py: 0.5, px: 1 },
                            }}
                          >
                            {[0.5, 0.75, 1, 1.25, 1.5, 2].map((rate) => (
                              <MenuItem key={rate} value={rate} sx={{ fontSize: 13 }}>
                                {rate}x
                              </MenuItem>
                            ))}
                          </Select>
                        </FormControl>
                      </Stack>

                      {!timeRange && (
                        <Typography
                          sx={{ fontSize: 11, color: "#DC2626" }}
                        >
                          Câu hỏi này chưa có TimeStart hoặc TimeEnd hợp lệ.
                        </Typography>
                      )}
                    </Stack>
                  </>
                )}
              </Box>

              {/* ================================= */}
              {/* QUESTION CONTENT */}
              {/* ================================= */}
              {/* {currentQuestion.content && (
                <Box sx={{ mb: 1.5 }}>
                  <Typography
                    sx={{
                      fontSize: 14,
                      fontWeight: 600,
                      color: "#334155",
                      lineHeight: 1.6,
                    }}
                  >
                    {currentQuestion.content}
                  </Typography>
                </Box>
              )} */}

              {/* HINT */}
              {currentQuestion.hint && (
                <Box
                  sx={{
                    mb: 1.5,
                    p: 1,
                    bgcolor: "#FFF7ED",
                    border: "1px solid #FED7AA",
                    borderRadius: 1.5,
                  }}
                >
                  <Typography
                    sx={{
                      fontSize: 12,
                      color: "#C2410C",
                      fontWeight: 600,
                    }}
                  >
                    Hint: {currentQuestion.hint}
                  </Typography>
                </Box>
              )}

              {/* ================================= */}
              {/* ANSWER INPUT */}
              {/* ================================= */}
              <Box sx={{ maxWidth: 700 }}>
                <TextField
                  inputRef={answerInputRef}
                  multiline
                  minRows={3}
                  maxRows={6}
                  fullWidth
                  value={userAnswer}
                  onChange={(e) => {
                    setUserAnswer(e.target.value);

                    // Khi người dùng sửa câu trả lời,
                    // cho phép kiểm tra lại.
                    setIsChecked(false);
                    setIsCorrect(false);
                    setAnswerDiff(null);
                  }}
                  placeholder="Type what you hear..."
                  disabled={isChecked && isCorrect}
                  sx={{
                    "& .MuiOutlinedInput-root": {
                      p: 1.5,
                      alignItems: "flex-start",
                      borderRadius: 2,
                      fontSize: 16,
                      bgcolor: "#FFFFFF",
                      "& fieldset": {
                        borderColor: "#CBD5E1",
                      },
                      "&:hover fieldset": {
                        borderColor: "#0EA5E9",
                      },
                      "&.Mui-focused fieldset": {
                        borderColor: "#0284C7",
                      },
                    },
                    "& textarea": {
                      lineHeight: 1.7,
                    },
                  }}
                />

                {/* ACTION BUTTONS */}
                <Stack
                  direction="row"
                  spacing={1}
                  mt={1.2}
                  flexWrap="wrap"
                >
                  <Button
                    variant="contained"
                    onClick={handleCheck}
                    disabled={
                      !userAnswer.trim() ||
                      !correctAnswer.trim() ||
                      (isChecked && isCorrect)
                    }
                    sx={{
                      px: 2.5,
                      py: 0.8,
                      bgcolor: "#0284C7",
                      borderRadius: 1.5,
                      textTransform: "none",
                      fontWeight: 700,
                      boxShadow: "none",
                      "&:hover": {
                        bgcolor: "#0369A1",
                        boxShadow: "none",
                      },
                    }}
                  >
                    Check answer
                  </Button>

                  <Button
                    variant="outlined"
                    onClick={handleNext}
                    disabled={questionIndex >= totalQuestions - 1}
                    startIcon={<SkipNextRoundedIcon />}
                    sx={{
                      px: 2,
                      borderColor: "#CBD5E1",
                      color: "#475569",
                      borderRadius: 1.5,
                      textTransform: "none",
                    }}
                  >
                    Skip
                  </Button>
                </Stack>

                <Typography
                  sx={{
                    mt: 1,
                    fontSize: 11,
                    color: "#94A3B8",
                    lineHeight: 1.6,
                  }}
                >
                  Phím tắt: Ctrl để phát/tạm dừng audio · Enter để kiểm tra; nếu đúng, Enter lần nữa để sang câu tiếp theo (audio tự phát) · Shift + Enter để xuống dòng.
                </Typography>

                {/* ================================= */}
                {/* ANSWER RESULT */}
                {/* ================================= */}
                {isChecked && (
                  <Box sx={{ mt: 2 }}>
                    <Stack
                      direction="row"
                      alignItems="center"
                      spacing={1}
                    >
                      {isCorrect ? (
                        <>
                          <CheckCircleRoundedIcon
                            sx={{ color: "#16A34A" }}
                          />

                          <Typography
                            sx={{
                              color: "#16A34A",
                              fontWeight: 700,
                              fontSize: 16,
                            }}
                          >
                            Correct!
                          </Typography>
                        </>
                      ) : (
                        <>
                          <CancelRoundedIcon
                            sx={{ color: "#DC2626" }}
                          />

                          <Typography
                            sx={{
                              color: "#DC2626",
                              fontWeight: 700,
                              fontSize: 16,
                            }}
                          >
                            Incorrect. Try again!
                          </Typography>
                        </>
                      )}
                    </Stack>

                    {shouldShowAnswer && (
                      <Paper
                        elevation={0}
                        sx={{
                          mt: 1,
                          p: 1.5,
                          bgcolor: "#F0F9FF",
                          border: "1px solid #BAE6FD",
                          borderRadius: 2,
                        }}
                      >
                        <Typography
                          sx={{
                            fontSize: 12,
                            fontWeight: 700,
                            color: "#0369A1",
                            mb: 0.5,
                          }}
                        >
                          Correct answer
                        </Typography>

                        <Typography
                          sx={{
                            fontSize: 15,
                            lineHeight: 1.7,
                            color: "#0F172A",
                            overflowWrap: "anywhere",
                          }}
                        >
                          {displayedAnswerWords.map((word, index) => {
                            const isMasked = !showFullAnswer && index >= visibleAnswerWordCount;
                            const status = answerDiff?.expectedFeedback?.[index]?.status;
                            const color = isMasked
                              ? "#64748B"
                              : status === "correct"
                                ? "#059669"
                                : status === "wrong" || status === "missing"
                                  ? "#DC2626"
                                  : "#0F172A";

                            return (
                              <Box
                                component="span"
                                key={`${index}-${word}`}
                                sx={{
                                  color,
                                  fontWeight: !isMasked && (status === "correct" || status === "wrong" || status === "missing") ? 700 : 400,
                                  mr: index < displayedAnswerWords.length - 1 ? 0.6 : 0,
                                }}
                              >
                                {isMasked ? "***" : word}
                              </Box>
                            );
                          })}
                        </Typography>
                        
                      </Paper>
                      
                    )}
                    <FormControlLabel
                      sx={{ m: 0 }}
                      control={
                        <Checkbox
                          size="small"
                          checked={showFullAnswer}
                          onChange={(e) => setShowFullAnswer(e.target.checked)}
                        />
                      }
                      label="Show full answer"
                    />
                  </Box>
                )}

                {/* NO ANSWER DATA */}
                {!correctAnswer && (
                  <Typography
                    sx={{
                      mt: 1.5,
                      fontSize: 12,
                      color: "#94A3B8",
                    }}
                  >
                    Chưa có dữ liệu đáp án cho câu hỏi này.
                  </Typography>
                )}
              </Box>

              {/* BOTTOM NAVIGATION */}
              <Divider sx={{ my: 2.5 }} />

              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
              >
                <Typography
                  sx={{ fontSize: 12, color: "#94A3B8" }}
                >
                  Question {questionIndex + 1} of {totalQuestions}
                </Typography>

                <Button
                  variant="contained"
                  endIcon={<ArrowForwardRoundedIcon />}
                  onClick={handleNext}
                  disabled={questionIndex >= totalQuestions - 1}
                  sx={{
                    bgcolor: "#0284C7",
                    textTransform: "none",
                    borderRadius: 1.5,
                    boxShadow: "none",
                    "&:hover": {
                      bgcolor: "#0369A1",
                      boxShadow: "none",
                    },
                  }}
                >
                  Next
                </Button>
              </Stack>
            </Box>
          )}

          {/* ================================= */}
          {/* FULL TRANSCRIPT */}
          {/* ================================= */}
          {tab === 1 && (
            <Box sx={{ p: { xs: 1.5, sm: 2.5 } }}>
              <Stack
                direction={{ xs: "column", md: "row" }}
                spacing={2}
                alignItems="stretch"
              >
                {/* LEFT: PLAYER + SELECTED TRANSCRIPT */}
                <Box sx={{ flex: 1.35, minWidth: 0 }}>
                  <Paper
                    elevation={0}
                    sx={{
                      p: { xs: 1.5, sm: 2 },
                      border: "1px solid #E2E8F0",
                      borderRadius: 2.5,
                      bgcolor: "#F8FAFC",
                    }}
                  >
                    <Stack direction="row" alignItems="center" spacing={1} mb={1.5}>
                      <HeadphonesOutlinedIcon sx={{ color: "#0284C7", fontSize: 23 }} />
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 800, color: "#0F172A", fontSize: 14 }}>
                          Full audio
                        </Typography>
                        <Typography sx={{ color: "#64748B", fontSize: 11 }}>
                          {activeTranscriptSegment?.title || "Listening transcript"}
                        </Typography>
                      </Box>
                      <Chip
                        size="small"
                        label={`${transcriptIndex + 1} / ${Math.max(fullTranscriptSegments.length, 1)}`}
                        sx={{ bgcolor: "#E0F2FE", color: "#0369A1", fontWeight: 700 }}
                      />
                    </Stack>

                    {currentAudio ? (
                      <audio
                        ref={fullTranscriptAudioRef}
                        src={currentAudio}
                        preload="metadata"
                        onLoadedMetadata={(event) => {
                          setTranscriptDuration(event.currentTarget.duration || 0);
                          const segment = fullTranscriptSegments[transcriptIndex];
                          if (segment && Number.isFinite(segment.start) && segment.start >= 0) {
                            event.currentTarget.currentTime = segment.start;
                            setTranscriptCurrentTime(segment.start);
                          }
                        }}
                        onDurationChange={(event) => setTranscriptDuration(event.currentTarget.duration || 0)}
                        onTimeUpdate={handleTranscriptTimeUpdate}
                        onPlay={() => setTranscriptPlaying(true)}
                        onPause={() => setTranscriptPlaying(false)}
                        onEnded={() => setTranscriptPlaying(false)}
                        onError={() => setAudioError("Không thể tải file audio transcript.")}
                      />
                    ) : (
                      <Alert severity="warning">Bài Listening chưa có đường dẫn audio.</Alert>
                    )}

                    {audioError && <Alert severity="error" sx={{ mb: 1 }}>{audioError}</Alert>}

                    <Stack direction="row" alignItems="center" spacing={1}>
                      <Typography sx={{ fontSize: 11, color: "#64748B", minWidth: 38, fontVariantNumeric: "tabular-nums" }}>
                        {formatAudioTime(transcriptCurrentTime)}
                      </Typography>
                      <Slider
                        size="small"
                        min={0}
                        max={transcriptDuration || 1}
                        value={Math.min(transcriptCurrentTime, transcriptDuration || 0)}
                        onChange={(_, value) => {
                          const audio = fullTranscriptAudioRef.current;
                          if (!audio) return;
                          audio.currentTime = Number(value);
                          setTranscriptCurrentTime(Number(value));
                        }}
                        sx={{ color: "#0284C7", py: 1 }}
                      />
                      <Typography sx={{ fontSize: 11, color: "#64748B", minWidth: 38, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                        {formatAudioTime(transcriptDuration)}
                      </Typography>
                    </Stack>

                    <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1}>
                      <Stack direction="row" alignItems="center" spacing={0.5}>
                        <Tooltip title="Đoạn trước">
                          <span>
                            <IconButton size="small" onClick={() => goToTranscriptSegment(-1)} disabled={transcriptIndex <= 0}>
                              <SkipPreviousRoundedIcon />
                            </IconButton>
                          </span>
                        </Tooltip>
                        <IconButton
                          onClick={toggleTranscriptPlayback}
                          sx={{ bgcolor: "#0284C7", color: "white", width: 42, height: 42, "&:hover": { bgcolor: "#0369A1" } }}
                        >
                          {transcriptPlaying ? <PauseRoundedIcon /> : <PlayArrowRoundedIcon />}
                        </IconButton>
                        <Tooltip title="Đoạn tiếp theo">
                          <span>
                            <IconButton size="small" onClick={() => goToTranscriptSegment(1)} disabled={transcriptIndex >= fullTranscriptSegments.length - 1}>
                              <SkipNextRoundedIcon />
                            </IconButton>
                          </span>
                        </Tooltip>
                        <Tooltip title={transcriptRepeat ? "Tắt lặp đoạn" : "Lặp đoạn đang chọn"}>
                          <IconButton
                            size="small"
                            onClick={() => setTranscriptRepeat((value) => !value)}
                            sx={{ color: transcriptRepeat ? "#0284C7" : "#64748B", bgcolor: transcriptRepeat ? "#E0F2FE" : "transparent" }}
                          >
                            <ReplayRoundedIcon />
                          </IconButton>
                        </Tooltip>
                      </Stack>

                      <Stack direction="row" alignItems="center" spacing={0.75}>
                        <Tooltip title={transcriptMuted ? "Bật âm lượng" : "Tắt âm lượng"}>
                          <IconButton size="small" onClick={() => setTranscriptMuted((value) => !value)}>
                            {transcriptMuted || transcriptVolume === 0 ? <VolumeOffRoundedIcon /> : <VolumeUpRoundedIcon />}
                          </IconButton>
                        </Tooltip>
                        <Box sx={{ width: 76 }}>
                          <Slider
                            size="small"
                            min={0}
                            max={1}
                            step={0.05}
                            value={transcriptVolume}
                            onChange={(_, value) => setTranscriptVolume(Number(value))}
                            sx={{ color: "#0284C7", py: 1 }}
                          />
                        </Box>
                        <FormControl size="small" sx={{ minWidth: 82 }}>
                          <Select
                            value={transcriptRate}
                            onChange={(event) => setTranscriptRate(Number(event.target.value))}
                            sx={{ fontSize: 12, height: 32, bgcolor: "white" }}
                          >
                            {[0.75, 1, 1.25, 1.5, 1.75, 2].map((rate) => (
                              <MenuItem key={rate} value={rate} sx={{ fontSize: 12 }}>{rate}x</MenuItem>
                            ))}
                          </Select>
                        </FormControl>
                      </Stack>
                    </Stack>
                  </Paper>

                  <Paper
                    elevation={0}
                    sx={{ mt: 2, p: { xs: 1.5, sm: 2 }, border: "1px solid #BAE6FD", borderRadius: 2.5, bgcolor: "#F0F9FF", minHeight: 170 }}
                  >
                    <Typography sx={{ fontSize: 11, fontWeight: 800, color: "#0369A1", textTransform: "uppercase", letterSpacing: 0.5, mb: 1 }}>
                      {activeTranscriptSegment?.title || "Selected transcript"}
                    </Typography>
                    <Typography sx={{ fontSize: 15, lineHeight: 2, color: "#0F172A", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                      {activeTranscriptSegment?.text || "Chưa có nội dung transcript cho đoạn này."}
                    </Typography>
                  </Paper>
                </Box>

                {/* RIGHT: SEGMENT LIST */}
                <Paper
                  elevation={0}
                  sx={{
                    width: { xs: "100%", md: 360 },
                    flexShrink: 0,
                    border: "1px solid #E2E8F0",
                    borderRadius: 2.5,
                    overflow: "hidden",
                    bgcolor: "#FFFFFF",
                  }}
                >
                  <Box sx={{ px: 1.75, py: 1.5, borderBottom: "1px solid #E2E8F0", bgcolor: "#F8FAFC" }}>
                    <Typography sx={{ fontSize: 14, fontWeight: 800, color: "#0F172A" }}>Audio segments</Typography>
                    <Typography sx={{ fontSize: 11, color: "#64748B", mt: 0.25 }}>
                      {fullTranscriptSegments.length} đoạn · tự highlight theo audio
                    </Typography>
                  </Box>
                  <Box sx={{ p: 1, maxHeight: { xs: 360, md: 620 }, overflowY: "auto" }}>
                    {fullTranscriptSegments.length ? fullTranscriptSegments.map((segment, index) => {
                      const selected = index === transcriptIndex;
                      const validRange = Number.isFinite(segment.start) && Number.isFinite(segment.end) && segment.end > segment.start;
                      return (
                        <Paper
                          key={segment.id}
                          ref={(node) => { transcriptListRefs.current[index] = node; }}
                          elevation={0}
                          onClick={() => playTranscriptSegment(index)}
                          sx={{
                            display: "flex",
                            alignItems: "flex-start",
                            gap: 1,
                            p: 1.25,
                            mb: 0.75,
                            cursor: "pointer",
                            borderRadius: 2,
                            border: selected ? "1px solid #7DD3FC" : "1px solid transparent",
                            bgcolor: selected ? "#E0F2FE" : "#FFFFFF",
                            transition: "background-color 150ms ease",
                            "&:hover": { bgcolor: selected ? "#E0F2FE" : "#F8FAFC" },
                          }}
                        >
                          <IconButton
                            size="small"
                            onClick={(event) => { event.stopPropagation(); playTranscriptSegment(index); }}
                            sx={{ mt: 0.1, flexShrink: 0, color: selected ? "#FFFFFF" : "#0284C7", bgcolor: selected ? "#0284C7" : "#E0F2FE", width: 32, height: 32, "&:hover": { bgcolor: selected ? "#0369A1" : "#BAE6FD" } }}
                          >
                            {selected && transcriptPlaying ? <PauseRoundedIcon fontSize="small" /> : <PlayArrowRoundedIcon fontSize="small" />}
                          </IconButton>
                          <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
                              <Typography sx={{ fontSize: 12, fontWeight: 800, color: selected ? "#0369A1" : "#334155" }}>
                                {segment.title || `Đoạn ${index + 1}`}
                              </Typography>
                              {validRange && (
                                <Typography sx={{ fontSize: 10, color: "#64748B", flexShrink: 0 }}>
                                  {formatAudioTime(segment.start)} – {formatAudioTime(segment.end)}
                                </Typography>
                              )}
                            </Stack>
                            <Typography sx={{ mt: 0.35, fontSize: 12, lineHeight: 1.6, color: selected ? "#0C4A6E" : "#64748B", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                              {segment.text}
                            </Typography>
                          </Box>
                        </Paper>
                      );
                    }) : (
                      <Typography sx={{ p: 2, fontSize: 13, color: "#94A3B8", textAlign: "center" }}>
                        Chưa có dữ liệu transcript cho bài Listening này.
                      </Typography>
                    )}
                  </Box>
                </Paper>
              </Stack>
            </Box>
          )}
        </Paper>
      </Container>

      {/* ================================= */}
      {/* SETTINGS DIALOG */}
      {/* ================================= */}
      <Dialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        fullWidth
        maxWidth="xs"
        PaperProps={{
          sx: {
            borderRadius: 3,
            p: 0.5,
          },
        }}
      >
        <DialogTitle
          sx={{
            fontSize: 17,
            fontWeight: 800,
            color: "#0F172A",
          }}
        >
          Dictation Settings
        </DialogTitle>

        <DialogContent>
          <Stack spacing={1}>
            <FormControlLabel
              control={
                <Checkbox
                  checked={showAnswerImmediately}
                  onChange={(e) =>
                    setShowAnswerImmediately(e.target.checked)
                  }
                  sx={{
                    color: "#0284C7",
                    "&.Mui-checked": {
                      color: "#0284C7",
                    },
                  }}
                />
              }
              label={
                <Typography fontSize={14}>
                  Show answer immediately
                </Typography>
              }
            />

            <FormControlLabel
              control={
                <Checkbox
                  checked={showFullAnswer}
                  onChange={(e) =>
                    setShowFullAnswer(e.target.checked)
                  }
                  sx={{
                    color: "#0284C7",
                    "&.Mui-checked": {
                      color: "#0284C7",
                    },
                  }}
                />
              }
              label={
                <Typography fontSize={14}>
                  Show full answer
                </Typography>
              }
            />
          </Stack>
        </DialogContent>

        <DialogActions sx={{ px: 2, pb: 2 }}>
          <Button
            onClick={() => setSettingsOpen(false)}
            sx={{
              textTransform: "none",
              color: "#64748B",
            }}
          >
            Close
          </Button>

          <Button
            variant="contained"
            onClick={() => setSettingsOpen(false)}
            sx={{
              bgcolor: "#0284C7",
              textTransform: "none",
              boxShadow: "none",
              "&:hover": {
                bgcolor: "#0369A1",
                boxShadow: "none",
              },
            }}
          >
            Save settings
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
